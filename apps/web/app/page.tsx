"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LockIcon, MicIcon } from "@/components/hqyt/icons";
import {
  createInteractionClient,
  type InteractionClient,
} from "@/lib/interaction-client";
import {
  assertCanMutateAdvice,
  createOfflineGate,
} from "@/lib/cache/online";
import { createStubVoiceAdapter } from "@/lib/voice/stub-voice-adapter";
import type { VoicePort } from "@/lib/voice/voice-port";
import type { ProductCardSnapshot } from "@hqyt/domain";

type Phase = "home" | "listening" | "processing" | "advice";

type UiProduct = ProductCardSnapshot & {
  monogram: string;
  pitch: string;
  benefits: string[];
  usage?: string;
};

type AdviceState = {
  userText: string;
  paragraphs: string[];
  products: UiProduct[];
  disclaimer: string;
};

const SAMPLE_PROMPTS = [
  "最近睡眠浅",
  "想了解调理脾胃",
  "给长辈选滋补礼盒",
] as const;

const FALLBACK_DISCLAIMER =
  "以上为养生参考，不能替代执业医师诊断或处方。如有不适，请线下就医。";

const TENANT_ID = "huqingyutang";

function monogramOf(name: string): string {
  return name.replace(/（.*?）/g, "").slice(0, 1) || "余";
}

function toUiProduct(card: ProductCardSnapshot): UiProduct {
  return {
    ...card,
    monogram: monogramOf(card.name),
    pitch: card.benefitSummary,
    benefits: card.benefitTags ?? [],
  };
}

function PttControl({
  pressed,
  live,
  onClick,
  disabled,
  size = 28,
  label = "点击说话",
}: {
  pressed: boolean;
  live?: boolean;
  onClick: () => void;
  disabled?: boolean;
  size?: number;
  label?: string;
}) {
  return (
    <div className={`hqyt-ptt-wrap${live ? " is-live" : ""}`}>
      <span className="hqyt-ptt-ring" aria-hidden />
      <button
        type="button"
        className="hqyt-ptt"
        aria-label={label}
        aria-pressed={pressed}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        onClick={onClick}
      >
        <MicIcon size={size} />
      </button>
    </div>
  );
}

function apiBase(): string {
  return (
    process.env.NEXT_PUBLIC_ADVISOR_API_URL ?? "http://127.0.0.1:8787"
  );
}

export default function HomePage() {
  const [phase, setPhase] = useState<Phase>("home");
  const [advice, setAdvice] = useState<AdviceState | null>(null);
  const [selected, setSelected] = useState<UiProduct | null>(null);
  const [online, setOnline] = useState(true);
  const [partial, setPartial] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clientRef = useRef<InteractionClient | null>(null);
  const voiceRef = useRef<VoicePort | null>(null);
  const abortingRef = useRef(false);
  const gate = useMemo(() => createOfflineGate(() => online), [online]);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    clientRef.current = createInteractionClient(apiBase(), gate);
  }, [gate]);

  const ensureSession = useCallback(async () => {
    if (sessionId) return sessionId;
    const client = clientRef.current!;
    const { sessionId: id } = await client.createSession(TENANT_ID);
    setSessionId(id);
    return id;
  }, [sessionId]);

  const runTurn = useCallback(
    async (prompt: string, channel: "text" | "voice") => {
      const mutate = assertCanMutateAdvice({ online });
      if (!mutate.allowed) {
        setError("离线仅可浏览缓存历史，无法提交新的咨询。");
        return;
      }
      setError(null);
      setSelected(null);
      setAdvice(null);
      setPhase("processing");

      try {
        const id = await ensureSession();
        const client = clientRef.current!;
        const clientRequestId = `cr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        let text = "";
        let tts = "";
        let cards: ProductCardSnapshot[] = [];
        let disclaimer = FALLBACK_DISCLAIMER;

        for await (const ev of client.submitTurn({
          schemaVersion: 1,
          tenantId: TENANT_ID,
          sessionId: id,
          clientRequestId,
          channel,
          inputText: prompt,
        })) {
          if (ev.type === "product_cards") cards = ev.cards;
          if (ev.type === "assistant_text") {
            text = ev.displayText ?? ev.delta;
            tts = ev.ttsText ?? tts;
          }
          if (ev.type === "safety") {
            disclaimer = ev.disclaimer;
          }
        }

        const paragraphs = text
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean)
          .filter((p) => p !== disclaimer);

        setAdvice({
          userText: prompt,
          paragraphs: paragraphs.length ? paragraphs : [text],
          products: cards.map(toUiProduct),
          disclaimer,
        });
        setPhase("advice");

        if (tts && voiceRef.current && !abortingRef.current) {
          void voiceRef.current.speak(tts).catch(() => undefined);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg === "offline_readonly" ? "离线不可提交咨询。" : msg);
        setPhase("home");
      }
    },
    [ensureSession, online],
  );

  const startVoice = useCallback(async () => {
    const mutate = assertCanMutateAdvice({ online });
    if (!mutate.allowed) {
      setError("离线仅可浏览缓存历史，无法使用语音。");
      return;
    }

    // Barge-in: second press during speak/processing cancels
    if (phase === "listening" || phase === "processing" || phase === "advice") {
      abortingRef.current = true;
      await voiceRef.current?.abortTurn();
      if (sessionId && clientRef.current) {
        await clientRef.current.cancel(sessionId, TENANT_ID);
      }
      abortingRef.current = false;
      setPhase("home");
      return;
    }

    setError(null);
    setPartial("");
    setPhase("listening");

    const voice = createStubVoiceAdapter({
      onCancelApi: async () => {
        if (sessionId && clientRef.current) {
          await clientRef.current.cancel(sessionId, TENANT_ID);
        }
      },
    });
    voiceRef.current = voice;

    await voice.startListening({
      onPartial: (t) => setPartial(t),
      onFinal: (final) => {
        setPartial("");
        void runTurn(final, "voice");
      },
    });
  }, [online, phase, runTurn, sessionId]);

  function resetHome() {
    void voiceRef.current?.abortTurn();
    setPhase("home");
    setAdvice(null);
    setSelected(null);
    setPartial("");
    setError(null);
  }

  if (phase === "home") {
    return (
      <main className="hqyt-hero" aria-label="胡庆余堂顾问首页">
        <div className="hqyt-hero__mark" aria-hidden>
          余
        </div>
        <div className="hqyt-hero__frame" aria-hidden />
        <div className="hqyt-hero__inner">
          <span className="hqyt-seal" aria-label="戒欺">
            戒欺
          </span>

          <div className="hqyt-brand-block">
            <h1 className="hqyt-brand">胡庆余堂</h1>
            <p className="hqyt-brand-sub">AI 养生顾问 · 国潮新声</p>
          </div>

          <h2 className="hqyt-hero-line">把身体的信号，说给庆余</h2>
          <p className="hqyt-hero-support">
            国潮新声，戒欺问养——说清楚，再听建议。
          </p>

          <div className="hqyt-cta-group">
            <PttControl
              pressed={false}
              disabled={!online}
              onClick={() => void startVoice()}
            />
            <p className="hqyt-ptt-label">点击说话</p>
            <button
              type="button"
              className="hqyt-text-fallback"
              disabled={!online}
              onClick={() =>
                void runTurn("最近睡眠浅，有什么调理方向？", "text")
              }
            >
              或输入您的养生问题…
            </button>
          </div>

          <div className="hqyt-suggestions" aria-label="示例问题">
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="hqyt-chip-prompt"
                disabled={!online}
                onClick={() => void runTurn(prompt, "text")}
              >
                {prompt}
              </button>
            ))}
          </div>

          {!online && (
            <p className="hqyt-disclaimer" role="status">
              当前离线：仅可浏览缓存历史，无法提交新咨询。
            </p>
          )}
          {error && (
            <p className="hqyt-disclaimer" role="alert">
              {error}
            </p>
          )}
          <p className="hqyt-disclaimer">{FALLBACK_DISCLAIMER}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="hqyt-consult" aria-label="养生咨询会话">
      <header className="hqyt-topbar">
        <h1 className="hqyt-topbar__brand">胡庆余堂</h1>
        <span className="hqyt-status" aria-live="polite">
          {phase === "listening" && (partial || "聆听中…")}
          {phase === "processing" && "庆余整理中…"}
          {phase === "advice" && "建议已备好"}
        </span>
        <button type="button" className="hqyt-reset" onClick={resetHome}>
          返回首页
        </button>
      </header>

      <div className="hqyt-thread">
        {(phase === "listening" || phase === "processing") && (
          <div className="hqyt-processing" role="status" aria-live="polite">
            <span />
            <span />
            <span />
            {phase === "listening" ? "请说完您的问题…" : "庆余整理中…"}
          </div>
        )}

        {advice && phase === "advice" && (
          <>
            <div className="hqyt-bubble-user">{advice.userText}</div>

            <section className="hqyt-advice" aria-label="顾问建议">
              <div className="hqyt-advice__mark">庆余顾问</div>
              {advice.paragraphs.map((p) => (
                <p key={p.slice(0, 12)} className="hqyt-advice__body">
                  {p}
                </p>
              ))}

              <div className="hqyt-products">
                {advice.products.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    className="hqyt-product-row"
                    onClick={() => setSelected(product)}
                  >
                    <div className="hqyt-product-row__head">
                      <div className="hqyt-monogram">{product.monogram}</div>
                      <div>
                        <h3 className="hqyt-product-row__title">
                          {product.name}
                        </h3>
                        <p className="hqyt-product-row__pitch">
                          {product.pitch}
                        </p>
                      </div>
                    </div>

                    <div className="hqyt-chip-row">
                      {product.benefits.slice(0, 2).map((b) => (
                        <span key={b} className="hqyt-chip hqyt-chip--benefit">
                          {b}
                        </span>
                      ))}
                      {(product.suitableFor ?? []).slice(0, 1).map((s) => (
                        <span key={s} className="hqyt-chip hqyt-chip--audience">
                          {s}
                        </span>
                      ))}
                      {product.cautions.slice(0, 1).map((c) => (
                        <span key={c} className="hqyt-chip hqyt-chip--caution">
                          使用注意 · {c}
                        </span>
                      ))}
                    </div>

                    <div className="hqyt-product-row__actions">
                      <span
                        className="hqyt-btn hqyt-btn--secondary hqyt-btn--disabled"
                        aria-disabled="true"
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.35rem",
                          }}
                        >
                          <LockIcon />
                          加入清单 · 即将开放
                        </span>
                      </span>
                      <span
                        className="hqyt-btn hqyt-btn--secondary hqyt-btn--disabled"
                        aria-disabled="true"
                      >
                        再次回购 · 即将开放
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <p className="hqyt-disclaimer">{advice.disclaimer}</p>
            </section>
          </>
        )}
      </div>

      <div className="hqyt-dock">
        <div className="hqyt-dock__inner">
          <PttControl
            pressed={phase === "listening"}
            live={phase === "listening"}
            size={22}
            disabled={!online && phase !== "listening"}
            onClick={() => void startVoice()}
          />
          <input
            className="hqyt-input"
            placeholder="或输入您的养生问题…"
            aria-label="文字输入"
            disabled={!online}
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.currentTarget.value.trim()) {
                void runTurn(e.currentTarget.value.trim(), "text");
                e.currentTarget.value = "";
              }
            }}
          />
        </div>
      </div>

      {selected && (
        <div
          className="hqyt-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selected.name}
          onClick={() => setSelected(null)}
        >
          <div className="hqyt-sheet" onClick={(e) => e.stopPropagation()}>
            <h3>{selected.name}</h3>
            <p>{selected.pitch}</p>
            <div className="hqyt-chip-row">
              {selected.cautions.map((c) => (
                <span key={c} className="hqyt-chip hqyt-chip--caution">
                  使用注意 · {c}
                </span>
              ))}
            </div>
            <div className="hqyt-product-row__actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="hqyt-btn hqyt-btn--secondary"
                disabled
                aria-disabled="true"
              >
                加入清单 · 即将开放
              </button>
              <button
                type="button"
                className="hqyt-btn hqyt-btn--secondary"
                disabled
                aria-disabled="true"
              >
                再次回购 · 即将开放
              </button>
            </div>
            <button
              type="button"
              className="hqyt-btn hqyt-btn--primary hqyt-sheet__close"
              onClick={() => setSelected(null)}
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
