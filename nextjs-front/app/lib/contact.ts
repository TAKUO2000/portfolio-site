"use client";

import {
  API_BASE_URL,
  getApiErrorMessage,
  getCsrfToken,
} from "@/app/auth/authClient";

/** 問い合わせフォームの項目。上限は API（laravel-back の StoreContactRequest）と合わせる */
export interface ContactInput {
  name: string;
  email: string;
  subject: string;
  body: string;
}

export type ContactField = keyof ContactInput;
export type ContactFieldErrors = Partial<Record<ContactField, string>>;

/** 画面に並んでいる順 */
export const CONTACT_FIELDS: ContactField[] = [
  "name",
  "email",
  "subject",
  "body",
];

const MAX_LENGTH: Record<ContactField, number> = {
  name: 100,
  email: 255,
  subject: 100,
  body: 5000,
};

const FIELD_LABELS: Record<ContactField, string> = {
  name: "名前",
  email: "メールアドレス",
  subject: "件名",
  body: "内容",
};

const SEND_FAILED_MESSAGE =
  "送信できませんでした。通信の状態を確かめて、もう一度お試しください。";

/** 送る前に、画面で分かる誤りを探す。誤りが無ければ空のオブジェクトを返す */
export function validateContact(input: ContactInput): ContactFieldErrors {
  const errors: ContactFieldErrors = {};

  for (const field of CONTACT_FIELDS) {
    const value = input[field].trim();
    if (!value) {
      if (field !== "subject") {
        errors[field] = `${FIELD_LABELS[field]}を入力してください`;
      }
      // 絵文字なども1文字と数える（API の数え方に合わせる）
    } else if ([...value].length > MAX_LENGTH[field]) {
      errors[field] =
        `${FIELD_LABELS[field]}は${MAX_LENGTH[field]}文字以内で入力してください`;
    } else if (field === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      errors.email = "メールアドレスの形が正しくありません";
    }
  }

  return errors;
}

/** 送信に失敗したときのエラー。項目ごとの誤り（422）があれば fieldErrors に入れる */
export class ContactSendError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: ContactFieldErrors = {},
  ) {
    super(message);
    this.name = "ContactSendError";
  }
}

/**
 * 問い合わせを送る。ログインは要らない。
 *
 * website はハニーポット（人には見えない入力欄）の値。値が入っていると、API は成功したように見せて捨てる
 */
export async function sendContact(
  input: ContactInput,
  website: string,
): Promise<void> {
  let response: Response;
  try {
    const xsrfToken = await getCsrfToken();
    response = await fetch(`${API_BASE_URL}/api/contact`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-XSRF-TOKEN": xsrfToken,
      },
      // 確かめた値（validateContact）と同じく、前後の空白を除いて送る
      body: JSON.stringify({
        name: input.name.trim(),
        email: input.email.trim(),
        subject: input.subject.trim(),
        body: input.body.trim(),
        website,
      }),
    });
  } catch {
    throw new ContactSendError(SEND_FAILED_MESSAGE);
  }

  if (response.ok) return;

  // サーバーの不具合（5xx）の応答は英語なので、画面には出さない
  if (response.status >= 500) throw new ContactSendError(SEND_FAILED_MESSAGE);

  const responseBody = await response.json().catch(() => null);
  const fieldErrors: ContactFieldErrors = {};
  if (response.status === 422) {
    for (const field of CONTACT_FIELDS) {
      const message = responseBody?.errors?.[field]?.[0];
      if (typeof message === "string") fieldErrors[field] = message;
    }
  }
  throw new ContactSendError(
    getApiErrorMessage(response.status, responseBody, SEND_FAILED_MESSAGE),
    fieldErrors,
  );
}
