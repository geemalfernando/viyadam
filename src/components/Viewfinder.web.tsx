import { useEffect, useImperativeHandle, useRef } from 'react';

import type { ViewfinderProps } from './viewfinderTypes';

type LightTrack = MediaTrackCapabilities & { torch?: boolean };

/**
 * The live camera in the browser. We open it ourselves, because expo-camera does not ask for
 * a size on the web, and browsers then often give 640 x 480. That is too blurry to read a bill.
 */
export function Viewfinder({ ref, light, onReady, onProblem }: ViewfinderProps) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);

  useEffect(() => {
    let closed = false;
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return onProblem('missing');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
        });
        track.current = stream.getVideoTracks()[0];
        if (closed || !video.current) return track.current.stop();
        video.current.srcObject = stream;
        await video.current.play();
        onReady({ hasLight: !!(track.current.getCapabilities?.() as LightTrack | undefined)?.torch });
      } catch (error) {
        if (!closed) onProblem(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'missing');
      }
    })();
    return () => {
      closed = true;
      track.current?.stop(); // turns the camera off when you leave
    };
    // Open the camera once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void track.current?.applyConstraints({ advanced: [{ torch: light } as MediaTrackConstraintSet] }).catch(() => {});
  }, [light]);

  useImperativeHandle(ref, () => ({
    async take() {
      const from = video.current;
      if (!from?.videoWidth) throw new Error('The camera is not ready');
      const canvas = document.createElement('canvas');
      canvas.width = from.videoWidth;
      canvas.height = from.videoHeight;
      canvas.getContext('2d')!.drawImage(from, 0, 0);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
      if (!blob) throw new Error('The camera gave no photo');
      return URL.createObjectURL(blob);
    },
  }));

  return <video ref={video} muted playsInline aria-label="Camera" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />;
}
