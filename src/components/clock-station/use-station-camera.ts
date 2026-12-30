import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_SIDE = 640;

/**
 * Front camera of the station while a person is clocking in. `snap` returns a small JPEG, or null
 * when there is no camera or it was not allowed: a missing photo never stops a clock-in.
 */
export function useStationCamera(active: boolean) {
    const video = useRef<HTMLVideoElement>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!active || !navigator.mediaDevices?.getUserMedia) return;
        let stream: MediaStream | null = null;
        let stopped = false;
        const element = video.current;
        navigator.mediaDevices
            .getUserMedia({ video: { facingMode: 'user', width: { ideal: MAX_SIDE } }, audio: false })
            .then(async (s) => {
                if (stopped || !element) {
                    s.getTracks().forEach((t) => t.stop());
                    return;
                }
                stream = s;
                element.srcObject = s;
                await element.play();
                if (!stopped) setReady(true);
            })
            .catch(() => {
                // No camera, or its use was refused. HR sees the clock-in without a photo.
            });
        return () => {
            stopped = true;
            setReady(false);
            stream?.getTracks().forEach((t) => t.stop());
            if (element) element.srcObject = null;
        };
    }, [active]);

    const snap = useCallback(async (): Promise<Blob | null> => {
        const v = video.current;
        if (!v || !v.videoWidth) return null;
        const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.75));
    }, []);

    return { video, ready, snap };
}
