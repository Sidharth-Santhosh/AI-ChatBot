import { useEffect, useRef, useState } from 'react';
import { captureVideoFrame } from '../utils/fileHelpers';

export default function CameraModal({ onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setCameraError('Could not access camera. Please allow camera permission and try again.');
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function handleTakePhoto() {
    try {
      const captured = captureVideoFrame(videoRef.current);
      onCapture(captured);
      onClose();
    } catch (err) {
      setCameraError(err.message || 'Failed to capture photo.');
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Camera capture">
      <div className="camera-modal" onClick={(e) => e.stopPropagation()}>
        <div className="camera-modal-header">
          <h3>Take a Photo</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close camera">
            ✕
          </button>
        </div>

        {cameraError ? (
          <div className="alert alert-error">{cameraError}</div>
        ) : (
          <div className="camera-preview-wrap">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onCanPlay={() => setReady(true)}
              className="camera-video"
            />
          </div>
        )}

        <div className="camera-modal-actions">
          <button type="button" className="edit-cancel-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="edit-save-btn"
            onClick={handleTakePhoto}
            disabled={!ready || Boolean(cameraError)}
          >
            Capture Photo
          </button>
        </div>
      </div>
    </div>
  );
}
