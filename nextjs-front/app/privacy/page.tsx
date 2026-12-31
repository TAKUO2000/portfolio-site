import type { Metadata } from "next";

import PolicyPage, {
  type PolicySection,
} from "@/app/components/policy/PolicyPage";
import {
  PolicyLines,
  PolicyLink,
  PolicyList,
  PolicyTable,
  PolicyText,
} from "@/app/components/policy/PolicyParts";
import { SITE_DATA } from "@/app/constants/siteData";

const { title, titleEn, lead } = SITE_DATA.policies.privacy;
const { name, email } = SITE_DATA.footer;
const MAIL_TO = `mailto:${email}`;

export const metadata: Metadata = {
  title,
  description: lead,
  alternates: { canonical: "/privacy" },
};

/**
 * 本文。実際に受け取っている情報と合わせておく。受け取る情報・使う外部のサービス・ログの残し方・
 * アクセス解析の有無を変えるときは、ここも直す
 */
const SECTIONS: PolicySection[] = [
  {
    id: "data",
    title: "受け取る情報",
    content: (
      <>
        <PolicyText>
          受け取る情報は、使う機能によって変わります。記事を読むだけなら、名前やメールアドレスの入力は要りません。
        </PolicyText>
        <PolicyTable
          rows={[
            {
              label: "ページを見たとき",
              content:
                "IPアドレス、ブラウザの種類、アクセスした日時とページ（サーバーの記録）",
            },
            {
              label: "会員登録したとき",
              content:
                "名前、メールアドレス、パスワード。パスワードは、元に戻せない形に変換して保存します",
            },
            {
              label: "ログインして使うとき",
              content:
                "ログインの状態、IPアドレス、ブラウザの種類、「いいね」をした記事",
            },
            {
              label: "コメントや掲示板に書き込んだとき",
              content: "書き込みの内容、書き込んだ日時",
            },
            {
              label: "問い合わせたとき",
              content: "名前、メールアドレス、件名、問い合わせの内容",
            },
          ]}
        />
        <PolicyText>
          コメントと掲示板の書き込みは、登録した名前と一緒にサイトに公開されます。メールアドレスは公開しません。
        </PolicyText>
      </>
    ),
  },
  {
    id: "purpose",
    title: "使いみち",
    content: (
      <>
        <PolicyList
          items={[
            "会員登録、ログイン、「いいね」、コメント、掲示板の機能を動かすため",
            "メールアドレスの確認と、パスワードの再設定のメールを送るため",
            "問い合わせに対応するため",
            "不正なアクセスや迷惑行為を防ぎ、不具合を調べるため",
          ]}
        />
        <PolicyText>
          これ以外の目的で使うときは、先にこのページでお知らせします。
        </PolicyText>
      </>
    ),
  },
  {
    id: "cookie",
    title: "Cookieと解析",
    content: (
      <>
        <PolicyText>
          ログインの状態を保つことと、不正な送信を防ぐことのために、Cookieを使います。広告や、ほかのサイトでの行動を追うためのCookieは使いません。
        </PolicyText>
        <PolicyText>
          ブラウザの設定でCookieを止めても、記事は読めます。会員登録とログインは使えなくなります。
        </PolicyText>
        <PolicyText>
          Google
          アナリティクスなどのアクセス解析は使っていません。使い始めるときは、先にこのページを書き直します。
        </PolicyText>
      </>
    ),
  },
  {
    id: "third",
    title: "外部のサービス",
    content: (
      <>
        <PolicyText>
          サイトを動かすために、次のサービスを使っています。受け取った情報は、必要な範囲でこれらのサービスの上に保存されたり、処理されたりします。
        </PolicyText>
        <PolicyTable
          rows={[
            {
              label: "Amazon Web Services",
              content:
                "サーバー、データベース、画像の保存、メールの送信（東京リージョン）",
            },
            { label: "Vercel", content: "画面の配信（アメリカの会社）" },
          ]}
        />
        <PolicyText>
          上のサービスを使う場合と、法令にもとづく場合を除き、本人の同意なしに、受け取った情報をほかの人や会社に渡すことはありません。
        </PolicyText>
      </>
    ),
  },
  {
    id: "period",
    title: "保管する期間",
    content: (
      <>
        <PolicyList
          items={[
            "登録した情報：退会するまで",
            "コメントと掲示板の書き込み：本人か運営者が削除するまで（返信は、返信先が削除されたときも消えます）",
            "問い合わせの内容：期限を決めずに保管します。削除の希望があれば消します",
            "サーバーの記録：容量の上限やサーバーの更新に合わせて、古いものから消えます",
          ]}
        />
        <PolicyText>
          削除したあとも、障害に備えたバックアップには一定の期間残り、古いものから順に消えます。
        </PolicyText>
      </>
    ),
  },
  {
    id: "request",
    title: "確認・訂正・削除",
    content: (
      <>
        <PolicyText>
          自分の情報の確認、訂正、削除、退会を希望するときは、
          <PolicyLink href="/contact">お問い合わせ</PolicyLink>か{" "}
          <PolicyLink href={MAIL_TO}>{email}</PolicyLink>{" "}
          に連絡してください。登録したメールアドレスから連絡をもらうなどの方法で、本人であることを確かめてから、運営者が手作業で対応します。
        </PolicyText>
        <PolicyText>
          将来は、サイトの画面から自分で退会できる機能を追加する予定です。
        </PolicyText>
      </>
    ),
  },
  {
    id: "change",
    title: "内容の変更",
    content: (
      <PolicyText>
        機能の追加などに合わせて、このページの内容を変えることがあります。大きく変えるときは、サイトの中でお知らせします。
      </PolicyText>
    ),
  },
  {
    id: "contact",
    title: "問い合わせ先",
    content: (
      <PolicyLines
        lines={[
          { label: "運営者", content: name },
          {
            label: "メール",
            content: <PolicyLink href={MAIL_TO}>{email}</PolicyLink>,
          },
          {
            label: "フォーム",
            content: <PolicyLink href="/contact">お問い合わせ</PolicyLink>,
          },
        ]}
      />
    ),
  },
];

export default function PrivacyPage() {
  return (
    <PolicyPage
      title={title}
      titleEn={titleEn}
      lead={lead}
      sections={SECTIONS}
      next={{ label: "利用規約を見る", href: "/terms" }}
    />
  );
}
