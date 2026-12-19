import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchChunks,
  fetchHealth,
  fetchSampleDocument,
  uploadDocument,
} from "./api";
import { ReadingCanvas } from "./components/ReadingCanvas";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import {
  DEFAULT_PARAMS,
  type ChunkItem,
  type ChunkMetrics,
  type DocumentMetadata,
  type HealthStatus,
  type StrategyName,
  type StrategyParamsMap,
} from "./types";

function cloneDefaults(): StrategyParamsMap {
  return structuredClone(DEFAULT_PARAMS);
}

export default function App() {
  const [doc, setDoc] = useState<DocumentMetadata | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [strategy, setStrategy] = useState<StrategyName>("recursive");
  const [params, setParams] = useState<StrategyParamsMap>(cloneDefaults);
  const [chunks, setChunks] = useState<ChunkItem[]>([]);
  const [metrics, setMetrics] = useState<ChunkMetrics | null>(null);
  const [computeMs, setComputeMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOverlaps, setShowOverlaps] = useState(true);

  const abortRef = useRef<AbortController | null>(null);

  // Load sample document on startup
  useEffect(() => {
    let active = true;
    fetchSampleDocument()
      .then((meta) => {
        if (active) setDoc(meta);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not reach backend API at /api."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Poll /api/health until MiniLM model is loaded
  useEffect(() => {
    let cancelled = false;
    let timerId: number | undefined;

    const poll = async () => {
      try {
        const status = await fetchHealth();
        if (cancelled) return;
        setHealth(status);
        if (!status.model_loaded) {
          timerId = window.setTimeout(poll, 2500);
        }
      } catch {
        if (!cancelled) {
          setHealth(null);
          timerId = window.setTimeout(poll, 3000);
        }
      }
    };

    poll();
    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  // Live debounced (180ms) chunking with AbortController
  const activeParams = params[strategy];
  const docId = doc?.doc_id ?? null;

  useEffect(() => {
    if (!docId) return;

    const timer = window.setTimeout(() => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      fetchChunks(
        docId,
        strategy,
        activeParams as unknown as Record<string, unknown>,
        controller.signal
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setChunks(res.chunks);
          setMetrics(res.metrics);
          setComputeMs(res.compute_ms);
          setError(null);
          // Refresh health once semantic chunking succeeds in case model just loaded
          if (strategy === "semantic") {
            fetchHealth()
              .then(setHealth)
              .catch(() => {});
          }
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(
            err instanceof Error ? err.message : "Failed to chunk document."
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
    };
  }, [docId, strategy, activeParams]);

  const handleUpdateParams = useCallback(
    <K extends StrategyName>(
      targetStrategy: K,
      patch: Partial<StrategyParamsMap[K]>
    ) => {
      setParams((prev) => ({
        ...prev,
        [targetStrategy]: {
          ...prev[targetStrategy],
          ...patch,
        },
      }));
    },
    []
  );

  const handleResetDefaults = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      [strategy]: structuredClone(DEFAULT_PARAMS[strategy]),
    }));
  }, [strategy]);

  const handleUploadFile = useCallback(async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const meta = await uploadDocument(file);
      setDoc(meta);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to upload document."
      );
    } finally {
      setUploading(false);
    }
  }, []);

  const handleUseSample = useCallback(async () => {
    setError(null);
    try {
      const meta = await fetchSampleDocument();
      setDoc(meta);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load sample document."
      );
    }
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#111318] text-[#F1F3F7] flex flex-col">
      <TopBar
        doc={doc}
        health={health}
        uploading={uploading}
        onUploadFile={handleUploadFile}
        onUseSample={handleUseSample}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar
          strategy={strategy}
          params={params}
          metrics={metrics}
          computeMs={computeMs}
          loading={loading}
          onStrategyChange={setStrategy}
          onUpdateParams={handleUpdateParams}
          onResetDefaults={handleResetDefaults}
        />

        <ReadingCanvas
          chunks={chunks}
          metrics={metrics}
          strategy={strategy}
          loading={loading}
          error={error}
          showOverlaps={showOverlaps}
          onToggleOverlaps={() => setShowOverlaps((v) => !v)}
          onUploadFile={handleUploadFile}
        />
      </div>
    </div>
  );
}
