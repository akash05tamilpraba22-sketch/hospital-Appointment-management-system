"""Hospital departments listing (public) and management (admin only)."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.audit import record_audit_event
from app.core.database import get_db
from app.core.deps import get_client_ip, require_admin
from app.models.models import Department, Doctor, User
from app.schemas.schemas import DepartmentCreate, DepartmentOut, DepartmentUpdate

router = APIRouter(prefix="/departments", tags=["Departments"])


def _serialize_departments(db: Session, departments: List[Department]) -> List[DepartmentOut]:
    counts = dict(
        db.query(Doctor.department_id, func.count(Doctor.id))
        .group_by(Doctor.department_id)
        .all()
    )
    results: List[DepartmentOut] = []
    for d in departments:
        results.append(
            DepartmentOut(
                id=d.id,
                name=d.name,
                code=d.code,
                description=d.description,
                floor_location=d.floor_location,
                head_name=d.head_name,
                doctor_count=int(counts.get(d.id, 0)),
                is_active=d.is_active,
            )
        )
    return results


@router.get("", response_model=List[DepartmentOut])
def list_departments(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Department)
    if not include_inactive:
        query = query.filter(Department.is_active == True)  # noqa: E712
    depts = query.order_by(Department.name.asc()).all()
    return _serialize_departments(db, depts)


@router.post("", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(Department).filter((Department.name == payload.name) | (Department.code == payload.code)).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Department name or code already exists")
    dept = Department(**payload.model_dump())
    db.add(dept)
    db.commit()
    db.refresh(dept)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.department_created",
        resource_type="department",
        resource_id=dept.id,
        ip_address=get_client_ip(request),
    )
    return _serialize_departments(db, [dept])[0]


@router.patch("/{department_id}", response_model=DepartmentOut)
def update_department(
    department_id: str,
    payload: DepartmentUpdate,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).filter(Department.id == department_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != dept.name:
        if db.query(Department).filter(Department.name == data["name"], Department.id != department_id).first():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Department name already exists")
    for field, value in data.items():
        setattr(dept, field, value)
    db.commit()
    db.refresh(dept)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.department_updated",
        resource_type="department",
        resource_id=dept.id,
        ip_address=get_client_ip(request),
        metadata=data,
    )
    return _serialize_departments(db, [dept])[0]
