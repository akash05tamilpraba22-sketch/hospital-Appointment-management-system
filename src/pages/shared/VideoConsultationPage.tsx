import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage } from '../../context/LanguageContext';
import { API_BASE_URL, getAccessToken } from '../../services/api';

export function VideoConsultationPage() {
  const { appointmentId } = useParams();
  const { user, backendReachable, isPreviewSession } = useAuth();
  const { appointments, doctors } = useHospital();
  const { t } = useLanguage();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [mediaError, setMediaError] = useState('');
  const [signalState, setSignalState] = useState<
    'preview_only' | 'connecting' | 'connected' | 'disconnected'
  >(backendReachable && !isPreviewSession ? 'connecting' : 'preview_only');

  const appt =
    appointments.find((a) => a.id === appointmentId) ||
    appointments.find((a) => a.consultation_type === 'video');
  const doctor = doctors.find((d) => d.id === appt?.doctor_id);

  useEffect(() => {
    if (!backendReachable || isPreviewSession || !appt) {
      setSignalState('preview_only');
      return;
    }
    const token = getAccessToken();
    if (!token) {
      setSignalState('disconnected');
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const baseApi = API_BASE_URL;
        const res = await fetch(`${baseApi}/video/appointments/${appt.id}/room`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) {
          setSignalState('disconnected');
          return;
        }
        const room = (await res.json()) as { room_reference: string };
        if (cancelled) return;
        const wsOrigin = baseApi.replace(/^http/, 'ws');
        const socket = new WebSocket(
          `${wsOrigin}/video/ws/${encodeURIComponent(room.room_reference)}?token=${encodeURIComponent(token)}`,
        );
        wsRef.current = socket;
        socket.onopen = () => setSignalState('connected');
        socket.onerror = () => setSignalState('disconnected');
        socket.onclose = () => setSignalState('disconnected');
      } catch {
        if (!cancelled) setSignalState('disconnected');
      }
    })();
    return () => {
      cancelled = true;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [backendReachable, isPreviewSession, appt]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const toggleCamera = async () => {
    setMediaError('');
    if (cameraOn) {
      streamRef.current?.getVideoTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: micOn });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraOn(true);
    } catch {
      setMediaError(t('cameraDenied'));
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    streamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
    setMicOn(next);
  };

  const returnPath = user ? `/${user.role}` : '/';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('videoTitle')}</h1>
          <p className="mt-1 text-sm text-[#6B5F66]">
            {appt
              ? `${appt.reference_code} · ${doctor?.user.full_name || t('assignedDoctor')}`
              : t('videoTitle')}
          </p>
        </div>
        <p className="text-xs font-medium text-[#6B5F66]">
          {signalState === 'connected'
            ? t('signalConnected')
            : signalState === 'connecting'
              ? t('signalConnecting')
              : t('signalPreview')}
        </p>
      </div>

      {mediaError && (
        <div className="text-sm text-[#92400E] bg-[#FEF3C7] border border-[#FCD34D] rounded-xl px-4 py-3">
          {mediaError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#521D32] rounded-2xl overflow-hidden aspect-video relative flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
          />
          {!cameraOn && (
            <div className="text-center px-6">
              <p className="text-sm font-semibold text-white">
                {user?.full_name || t('localFeedLabel')}
              </p>
              <p className="mt-1 text-xs text-[#F6E9EE]/80">{t('cameraOffHint')}</p>
            </div>
          )}
          <span className="absolute bottom-3 left-3 text-xs font-medium text-white bg-black/45 px-2.5 py-1 rounded-lg">
            {micOn ? t('micReady') : t('micMuted')}
          </span>
        </div>

        <div className="bg-[#3D1525] rounded-2xl overflow-hidden aspect-video relative flex items-center justify-center">
          <div className="text-center px-6">
            <p className="text-sm font-semibold text-white">
              {user?.role === 'doctor'
                ? t('assignedPatient')
                : doctor?.user.full_name || t('assignedDoctor')}
            </p>
            <p className="mt-1 text-xs text-[#F6E9EE]/80 max-w-xs mx-auto">{t('waitingForPeer')}</p>
          </div>
          <span className="absolute bottom-3 left-3 text-xs font-medium text-white bg-black/45 px-2.5 py-1 rounded-lg">
            {t('remoteParticipant')}
          </span>
        </div>
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleCamera}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl border border-[#DECED6] text-[#521D32] hover:bg-[#F6E9EE] inline-flex items-center gap-2"
        >
          {cameraOn ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
          <span>{cameraOn ? t('stopCamera') : t('startCamera')}</span>
        </button>

        <button
          type="button"
          onClick={toggleMic}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl border border-[#DECED6] text-[#521D32] hover:bg-[#F6E9EE] inline-flex items-center gap-2"
        >
          {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          <span>{micOn ? t('muteMic') : t('unmuteMic')}</span>
        </button>

        <Link
          to={returnPath}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl bg-[#9F1239] text-white hover:bg-[#881337] inline-flex items-center gap-2"
        >
          <PhoneOff className="w-4 h-4" />
          <span>{t('leaveCall')}</span>
        </Link>
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-5 text-xs text-[#6B5F66] leading-relaxed">
        {t('recordingOffNote')} {t('videoRoomNote')}
      </div>
    </div>
  );
}
