"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";

import WindowTitleBar from "@/app/components/ui/WindowTitleBar";
import { SITE_DATA } from "@/app/constants/siteData";
import {
  CONTACT_FIELDS,
  type ContactField,
  type ContactFieldErrors,
  type ContactInput,
  ContactSendError,
  sendContact,
  validateContact,
} from "@/app/lib/contact";

const BUTTON =
  "pixel-card pixel-press flex h-11 cursor-pointer items-center justify-center bg-neutral-950 px-4 text-sm text-white [--pixel-c:var(--color-neutral-950)] disabled:cursor-not-allowed disabled:bg-neutral-400 disabled:[--pixel-c:var(--color-neutral-400)]";

const LINK = "text-[#2c5aa0] underline decoration-2 underline-offset-4";

/** 項目の名前と入力欄、誤りの説明。入力欄と説明は aria-describedby でつなぐ */
function Field({
  id,
  label,
  error,
  children,
}: {
  id: ContactField;
  label: string;
  error?: string;
  children: (props: {
    id: string;
    name: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={id} className="text-sm text-neutral-800">
        {label}
      </label>
      {children({
        id,
        name: id,
        className: `pixel-border-2 w-full bg-white px-3 text-base outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#2c5aa0] ${
          error ? "[--pixel-c:var(--color-red-700)]" : "[--pixel-c:#8a8a8a]"
        }`,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** 問い合わせのフォーム。送れたら、同じ場所に完了の案内を出す */
export default function ContactForm() {
  const [input, setInput] = useState<ContactInput>({
    name: "",
    email: "",
    subject: "",
    body: "",
  });
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({});
  const [sendError, setSendError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const sentHeadingRef = useRef<HTMLHeadingElement>(null);

  // フォームが消えるので、完了の見出しにフォーカスを移して、読み上げと画面の位置を合わせる
  useEffect(() => {
    if (isSent) sentHeadingRef.current?.focus();
  }, [isSent]);

  const change = (field: ContactField, value: string) => {
    setInput((current) => ({ ...current, [field]: value }));
    // 直し始めたら、その項目の誤りの表示を消す
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  /** 項目の誤りを出し、最初の誤りの入力欄へ移る */
  const showFieldErrors = (errors: ContactFieldErrors) => {
    setFieldErrors(errors);
    const first = CONTACT_FIELDS.find((field) => errors[field]);
    if (first)
      formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus();
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setSendError("");

    const errors = validateContact(input);
    showFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const website = String(
      new FormData(event.currentTarget).get("website") ?? "",
    );
    setIsSubmitting(true);
    try {
      await sendContact(input, website);
      setIsSent(true);
    } catch (error) {
      if (
        error instanceof ContactSendError &&
        Object.keys(error.fieldErrors).length > 0
      ) {
        showFieldErrors(error.fieldErrors);
      } else {
        setSendError(
          error instanceof Error ? error.message : "送信できませんでした。",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const errorCount = Object.values(fieldErrors).filter(Boolean).length;
  const { email } = SITE_DATA.footer;

  return (
    <div className="pixel-window mx-1 bg-white [--pixel-c:var(--color-foreground)] md:mx-0">
      <WindowTitleBar />
      {isSent ? (
        <div className="flex flex-col items-center gap-6 px-4.5 pt-10 pb-7 text-center md:px-10 md:pt-16 md:pb-14">
          {/* 封筒のドット絵。飾りなので読み上げない */}
          <svg
            viewBox="0 0 16 12"
            shapeRendering="crispEdges"
            aria-hidden="true"
            className="h-18 w-24"
          >
            <path className="fill-foreground" d="M0 0h16v12H0z" />
            <path fill="#f5f0e8" d="M1 1h14v10H1z" />
            <path
              className="fill-pixel-shadow"
              d="M1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h4v1H6zM10 5h1v1h-1zM11 4h1v1h-1zM12 3h1v1h-1zM13 2h1v1h-1zM14 1h1v1h-1z"
            />
          </svg>
          <h2
            ref={sentHeadingRef}
            tabIndex={-1}
            className="text-xl leading-tight font-bold outline-none md:text-2xl"
          >
            送信しました
          </h2>
          <p className="text-sm leading-[1.85] text-gray-700 md:text-base">
            お問い合わせありがとうございます。
            <br />
            内容を読んで、メールで返信します。
          </p>
          <Link href="/" className={`${BUTTON} w-50`}>
            トップへ戻る
          </Link>
        </div>
      ) : (
        // 誤りは自分で日本語で出すので、ブラウザの検証は使わない
        <form
          ref={formRef}
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-5.5 px-4.5 pt-6 pb-7 md:gap-6.5 md:px-10 md:pt-8 md:pb-10"
        >
          {errorCount > 0 && (
            <p
              role="alert"
              className="pixel-border-2 bg-red-50 px-3.5 py-3 text-sm text-red-800 [--pixel-c:var(--color-red-700)]"
            >
              入力を確かめてください。直すところが{errorCount}つあります。
            </p>
          )}

          <Field id="name" label="名前" error={fieldErrors.name}>
            {({ className, ...props }) => (
              <input
                {...props}
                type="text"
                autoComplete="name"
                className={`${className} h-11`}
                value={input.name}
                onChange={(event) => change("name", event.target.value)}
                required
              />
            )}
          </Field>
          <Field
            id="email"
            label="メールアドレス（返信先）"
            error={fieldErrors.email}
          >
            {({ className, ...props }) => (
              <input
                {...props}
                type="email"
                autoComplete="email"
                className={`${className} h-11`}
                value={input.email}
                onChange={(event) => change("email", event.target.value)}
                required
              />
            )}
          </Field>
          <Field
            id="subject"
            label="件名（なくてもかまいません）"
            error={fieldErrors.subject}
          >
            {({ className, ...props }) => (
              <input
                {...props}
                type="text"
                autoComplete="off"
                className={`${className} h-11`}
                value={input.subject}
                onChange={(event) => change("subject", event.target.value)}
              />
            )}
          </Field>
          <Field id="body" label="内容" error={fieldErrors.body}>
            {({ className, ...props }) => (
              <textarea
                {...props}
                rows={8}
                className={`${className} block resize-y py-2.5 leading-[1.75]`}
                value={input.body}
                onChange={(event) => change("body", event.target.value)}
                required
              />
            )}
          </Field>

          {/*
            ハニーポット。自動投稿のプログラムだけが埋める入力欄で、値が入っていると API が捨てる。
            display: none にして、人の目・キーボード・読み上げ・ブラウザの自動入力のどれからも外す
          */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website">
              ウェブサイト（入力しないでください）
            </label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </div>

          {/* 読みに行っても入力した内容が消えないよう、新しいタブで開く */}
          <p className="text-sm leading-[1.75] text-gray-700">
            入力された情報は、問い合わせへの対応に使います。送信すると、
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              プライバシーポリシー
            </Link>
            に同意したことになります。
          </p>

          {sendError && (
            <p
              role="alert"
              className="pixel-border-2 bg-red-50 px-3.5 py-3 text-sm leading-relaxed text-red-800 [--pixel-c:var(--color-red-700)]"
            >
              {sendError}
              <br />
              うまくいかないときは、
              <a href={`mailto:${email}`} className={LINK}>
                {email}
              </a>
              へメールで送ってください。
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`${BUTTON} mx-1 md:w-60`}
          >
            {isSubmitting ? "送信中..." : "送信する"}
          </button>
        </form>
      )}
    </div>
  );
}
