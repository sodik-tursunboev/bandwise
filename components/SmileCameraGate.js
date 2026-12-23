'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Smile, Sparkles } from '@/components/ui/icons';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
const SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js';
// The script only runs if it is byte for byte the version that was checked.
const SCRIPT_HASH = 'sha384-gzn2n++arkvyhdNLmUf1s6F5NZ8iAbZ7FhIt+Zw7Jlf1n/vNTmZ3+cYr7S4ogyco';

function getWindow() {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function shouldShowNow() {
  try {
    const key = `smileGateDate_${getWindow()}`;
    return localStorage.getItem(key) !== new Date().toDateString();
  } catch {
    return false;
  }
}

const WINDOW_COMPLIMENTS = {
  morning: [
    'Good morning, Emma! You are beautiful, and today is going to be a great day!',
    "Rise and shine! Your smile is honestly the best part of my morning!",
  ],
  afternoon: [
    'Hi again, Emma! Hope your day is going wonderfully so far!',
    'A little afternoon check-in — you light up every room you walk into!',
  ],
  evening: [
    "Good evening, Emma! You've worked hard today — that's beautiful.",
    'One more smile before the day ends — you deserve it!',
  ],
};

export default function SmileCameraGate({ onDismiss }) {
  const [show, setShow] = useState(false);
  const [compliment, setCompliment] = useState('');
  const [stage, setStage] = useState('asking'); // asking | camera | detecting | success | error
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectionRef = useRef(null);
  const modelsLoadedRef = useRef(false);

  useEffect(() => {
    if (shouldShowNow()) {
      const win = getWindow();
      const options = WINDOW_COMPLIMENTS[win];
      setCompliment(options[Math.floor(Math.random() * options.length)]);
      setShow(true);
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markDoneToday = () => {
    try {
      localStorage.setItem(`smileGateDate_${getWindow()}`, new Date().toDateString());
    } catch {
      // storage unavailable — worst case it asks again, harmless
    }
  };

  const stopCamera = () => {
    clearInterval(detectionRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const finish = () => {
    stopCamera();
    markDoneToday();
    setShow(false);
    onDismiss?.();
  };

  const loadFaceApi = () =>
    new Promise((resolve, reject) => {
      if (window.faceapi) return resolve();
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.integrity = SCRIPT_HASH;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load smile detection.'));
      document.body.appendChild(script);
    });

  const startCameraDetection = async () => {
    setCameraError('');
    setStage('camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 240, height: 240 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setStage('detecting');

      if (!modelsLoadedRef.current) {
        await loadFaceApi();
        await Promise.all([
          window.faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          window.faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
        ]);
        modelsLoadedRef.current = true;
      }

      detectionRef.current = setInterval(async () => {
        if (!videoRef.current) return;
        try {
          const result = await window.faceapi
            .detectSingleFace(videoRef.current, new window.faceapi.TinyFaceDetectorOptions())
            .withFaceExpressions();
          const happy = result?.expressions?.happy || 0;
          if (happy > 0.6) {
            clearInterval(detectionRef.current);
            setStage('success');
            setTimeout(finish, 1400);
          }
        } catch {
          // a single failed detection frame is fine, just try again next tick
        }
      }, 350);
    } catch (err) {
      setCameraError(err.message || 'Camera access was blocked.');
      setStage('error');
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 px-4">
      <div className="w-full max-w-sm card p-7 text-center space-y-4 animate-pop">
        <h2 className="h-display text-xl text-ink">Hi Emma!</h2>
        <p className="text-[15px] text-ink leading-relaxed">{compliment}</p>
        <p className="text-[13px] text-sub">Please smile to open me!</p>

        {stage === 'asking' && (
          <button
            onClick={startCameraDetection}
            className="btn btn-primary inline-flex"
          >
            <Camera className="w-4 h-4" /> Turn on camera & smile
          </button>
        )}

        {(stage === 'camera' || stage === 'detecting' || stage === 'success') && (
          <div className="mx-auto w-40 h-40 rounded-[20px] overflow-hidden border-4 border-brand bg-mist relative">
            <video ref={videoRef} muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
            {stage === 'detecting' && (
              <div className="absolute inset-0 flex items-end justify-center pb-2">
                <p className="text-[13px] bg-white rounded-full px-2 py-0.5 text-ink">Looking for your smile…</p>
              </div>
            )}
            {stage === 'success' && (
              <div className="absolute inset-0 flex items-center justify-center bg-good-soft">
                <Smile className="w-10 h-10 text-ink animate-pop" />
              </div>
            )}
          </div>
        )}

        {stage === 'error' && (
          <p className="text-[13px] text-bad max-w-xs mx-auto">{cameraError} No worries — just tap below instead!</p>
        )}

        <button
          onClick={finish}
          className="block w-full text-[13px] text-sub hover:text-ink underline"
        >
          I&apos;m smiling, promise! Open without camera
        </button>
      </div>
    </div>
  );
}
