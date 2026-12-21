"use client";
import { FiCamera } from "react-icons/fi";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";

type Result =
  | { status: "ok" | "already_used"; ticket: { name: string; event_title: string; quantity: number }; checked_in_at: string }
  | { status: "not_found" | "error"; message: string };

export default function CheckInPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [checking, setChecking] = useState(false);
  const [count, setCount] = useState(0);

  const check = useCallback(async (code: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setChecking(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = (await res.json()) as Result;
      setResult(json);
      if (json.status === "ok") {
        setCount((c) => c + json.ticket.quantity);
        navigator.vibrate?.(120);
      } else {
        navigator.vibrate?.([80, 60, 80]);
      }
    } catch {
      setResult({ status: "error", message: "No connection. Try again." });
    } finally {
      setChecking(false);
      busyRef.current = false;
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  async function startCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
    } catch {
      setCameraError("Couldn't open the camera. Allow camera access, or type the code below.");
    }
  }

  // Read the camera a few times a second and look for a QR code.
  useEffect(() => {
    if (!scanning) return;
    const timer = setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || busyRef.current) return;
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) return;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
      if (!found?.data) return;
      // Don't re-check the same code over and over while it's still in view.
      const now = Date.now();
      if (found.data === lastCodeRef.current.code && now - lastCodeRef.current.at < 4000) return;
      lastCodeRef.current = { code: found.data, at: now };
      check(found.data);
    }, 300);
    return () => clearInterval(timer);
  }, [scanning, check]);

  useEffect(() => stopCamera, [stopCamera]);

  const banner =
    result?.status === "ok"
      ? "bg-green-600 text-[#fff]"
      : result?.status === "already_used"
      ? "bg-yellow-400 text-black"
      : "bg-rose-600 text-[#fff]";

  return (
    <main className="min-h-screen bg-white px-6 py-12">
      <div className="max-w-md mx-auto">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-900">← Back to admin</Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-1">Ticket check-in</h1>
        <p className="text-gray-500 text-sm mb-6">
          Scan a guest&apos;s QR code at the door. Each ticket works once. Checked in this session: <b>{count}</b>
        </p>

        <div className="relative aspect-square bg-gray-900 rounded-3xl overflow-hidden mb-4">
          <video ref={videoRef} playsInline muted className={"w-full h-full object-cover " + (scanning ? "" : "hidden")} />
          <canvas ref={canvasRef} className="hidden" />
          {scanning && <div className="absolute inset-10 border-4 border-white/80 rounded-2xl pointer-events-none" />}
          {!scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center px-6">
              <FiCamera className="w-12 h-12" aria-hidden="true" />
              <button onClick={startCamera} className="bg-red-600 text-white px-6 py-3 rounded-full font-bold text-sm hover:bg-red-700 transition">
                Start scanning
              </button>
            </div>
          )}
        </div>
        {scanning && (
          <button onClick={stopCamera} className="w-full border border-gray-200 text-gray-700 py-3 rounded-full text-sm font-semibold mb-4 hover:bg-gray-50">
            Stop camera
          </button>
        )}
        {cameraError && <p className="text-sm text-rose-400 mb-4">{cameraError}</p>}

        {(result || checking) && (
          <div className={"rounded-2xl p-5 mb-6 " + (checking ? "bg-gray-100 text-gray-700" : banner)}>
            {checking && <p className="font-semibold">Checking…</p>}
            {!checking && result && (result.status === "ok" || result.status === "already_used") && (
              <>
                <p className="text-xl font-bold mb-1">{result.status === "ok" ? "✓ Valid — let them in" : "Already used"}</p>
                <p className="text-sm">{result.ticket.name} · {result.ticket.quantity} ticket(s)</p>
                <p className="text-sm opacity-90">{result.ticket.event_title}</p>
                {result.status === "already_used" && (
                  <p className="text-xs mt-2">Checked in at {new Date(result.checked_in_at).toLocaleString("en-KE")}</p>
                )}
              </>
            )}
            {!checking && result && (result.status === "not_found" || result.status === "error") && (
              <p className="text-xl font-bold">✗ {result.message}</p>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); if (typed.trim()) check(typed.trim()); }}
          className="flex gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Or type code, e.g. A1B2-C3D4-E5F6"
            className="flex-1 border border-gray-300 rounded-full px-4 py-3 text-sm font-mono focus:outline-none focus:border-red-600"
          />
          <button type="submit" className="bg-gray-900 text-white px-5 py-3 rounded-full text-sm font-bold hover:bg-gray-700">
            Check
          </button>
        </form>
      </div>
    </main>
  );
}
