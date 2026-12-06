"use client";

import { useEffect, useRef, useState } from "react";
import { LockIcon, MicIcon } from "@/components/hqyt/icons";
import {
  DISCLAIMER,
  SAMPLE_PROMPTS,
  buildAdvice,
  type Product,
} from "@/lib/mock-advice";

type Phase = "home" | "listening" | "processing" | "advice";

type AdviceState = ReturnType<typeof buildAdvice>;

function PttControl({
  pressed,
  live,
  onClick,
  size = 28,
  label = "点击说话",
}: {
  pressed: boolean;
  live?: boolean;
  onClick: () => void;
  size?: number;
  label?: string;
}) {
  return (
    <div className={`hqyt-ptt-wrap${live ? " is-live" : ""}`}>
      <span className="hqyt-ptt-ring hqyt-ptt-ring--outer" aria-hidden />
      <span className="hqyt-ptt-ring" aria-hidden />
      <button
        type="button"
        className="hqyt-ptt"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
      >
        <MicIcon size={size} />
      </button>
    </div>
  );
}

export default function HomePage() {
  const [phase, setPhase] = useState<Phase>("home");
  const [advice, setAdvice] = useState<AdviceState | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const listenTimer = useRef<number | null>(null);
  const processTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (listenTimer.current) window.clearTimeout(listenTimer.current);
      if (processTimer.current) window.clearTimeout(processTimer.current);
    };
  }, []);

  function clearTimers() {
    if (listenTimer.current) window.clearTimeout(listenTimer.current);
    if (processTimer.current) window.clearTimeout(processTimer.current);
    listenTimer.current = null;
    processTimer.current = null;
  }

  function startConsultation(prompt: string) {
    clearTimers();
    setSelected(null);
    setAdvice(null);
    setPhase("listening");

    listenTimer.current = window.setTimeout(() => {
      setPhase("processing");
      processTimer.current = window.setTimeout(() => {
        setAdvice(buildAdvice(prompt));
        setPhase("advice");
      }, 900);
    }, 1100);
  }

  function resetHome() {
    clearTimers();
    setPhase("home");
    setAdvice(null);
    setSelected(null);
  }

  if (phase === "home") {
    return (
      <main className="hqyt-hero" aria-label="胡庆余堂顾问首页">
        <div className="hqyt-hero__grid" aria-hidden />
        <div className="hqyt-hero__inner">
          <p className="hqyt-meta">
            <span className="hqyt-meta__dot" aria-hidden />
            戒欺 · Signal
          </p>

          <div className="hqyt-brand-row">
            <h1 className="hqyt-brand">胡庆余堂</h1>
            <p className="hqyt-brand-sub">AI 养生顾问</p>
          </div>

          <h2 className="hqyt-hero-line">说出来，让庆余帮你理一理</h2>
          <p className="hqyt-hero-support">
            戒欺在心——说清信号，再听建议。AI 养生顾问，不是处方。
          </p>

          <div className="hqyt-cta-group">
            <PttControl
              pressed={false}
              onClick={() =>
                startConsultation("最近睡眠浅，有什么调理方向？")
              }
            />
            <p className="hqyt-ptt-label">点击说话</p>
            <button
              type="button"
              className="hqyt-text-fallback"
              onClick={() =>
                startConsultation("最近睡眠浅，有什么调理方向？")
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
                onClick={() => startConsultation(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <p className="hqyt-disclaimer">{DISCLAIMER}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="hqyt-consult" aria-label="养生咨询会话">
      <header className="hqyt-topbar">
        <h1 className="hqyt-topbar__brand">胡庆余堂</h1>
        <span className="hqyt-status" aria-live="polite">
          {phase === "listening" && "正在接收信号…"}
          {phase === "processing" && "信号整理中…"}
          {phase === "advice" && "建议已生成"}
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
            {phase === "listening" ? "请说完您的问题…" : "信号整理中…"}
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
                      {product.suitableFor.slice(0, 1).map((s) => (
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
                        去复购 · 即将开放
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <p className="hqyt-disclaimer">{DISCLAIMER}</p>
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
            onClick={() =>
              startConsultation("想了解调理脾胃，有什么温和方向？")
            }
          />
          <input
            className="hqyt-input"
            placeholder="或输入您的养生问题…"
            aria-label="文字输入"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.currentTarget.value.trim()) {
                startConsultation(e.currentTarget.value.trim());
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
            <p>
              <strong style={{ color: "var(--hqyt-color-text)" }}>用法：</strong>
              {selected.usage}
            </p>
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
              >
                加入清单 · 即将开放
              </button>
              <button
                type="button"
                className="hqyt-btn hqyt-btn--secondary"
                disabled
              >
                去复购 · 即将开放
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
