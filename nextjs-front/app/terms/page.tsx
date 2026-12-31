import type { Metadata } from "next";

import PolicyPage, {
  type PolicySection,
} from "@/app/components/policy/PolicyPage";
import {
  PolicyLink,
  PolicyList,
  PolicyText,
} from "@/app/components/policy/PolicyParts";
import { SITE_DATA } from "@/app/constants/siteData";

const { title, titleEn, lead } = SITE_DATA.policies.terms;
const { email } = SITE_DATA.footer;
const MAIL_TO = `mailto:${email}`;

export const metadata: Metadata = {
  title,
  description: lead,
  alternates: { canonical: "/terms" },
};

/** 本文。コメントや掲示板の動き（書き込める人・削除・退会の扱い）を変えるときは、ここも直す */
const SECTIONS: PolicySection[] = [
  {
    id: "scope",
    title: "この規約について",
    content: (
      <PolicyText>
        この規約は、TAKUO2000（運営者）が個人で運営するこのサイトを使う、すべての人に適用されます。個人情報の扱いは、
        <PolicyLink href="/privacy">プライバシーポリシー</PolicyLink>
        に書いています。
      </PolicyText>
    ),
  },
  {
    id: "account",
    title: "アカウント",
    content: (
      <PolicyList
        items={[
          "登録には、自分で受信できるメールアドレスを使ってください。",
          "パスワードは自分で管理し、ほかの人に教えたり貸したりしないでください。",
          "ほかの人になりすまして登録しないでください。",
        ]}
      />
    ),
  },
  {
    id: "ban",
    title: "禁止すること",
    content: (
      <PolicyList
        items={[
          "法令や公序良俗に反すること",
          "ほかの人への中傷、嫌がらせ、差別、脅し",
          "本人の許可なく、個人情報を書き込むこと",
          "著作権など、ほかの人の権利を侵害すること",
          "宣伝、スパム、同じ内容の連続した投稿",
          "不正なアクセスや、サーバーに大きな負荷をかけること",
          "そのほか、運営者がサイトの運営を妨げると判断したこと",
        ]}
      />
    ),
  },
  {
    id: "post",
    title: "書き込みの扱い",
    content: (
      <>
        <PolicyText>
          コメントと掲示板に書き込めるのは、会員登録をして、メールアドレスの確認が済んだ人です。書き込みは、登録した名前と一緒に公開されます。
        </PolicyText>
        <PolicyText>
          書き込みの著作権は、書いた人にあります。運営者は、このサイトに表示するために必要な範囲で、書き込みを使えるものとします。
        </PolicyText>
        <PolicyText>
          自分の書き込みは、自分で編集・削除できます。返信の付いたコメントを削除すると、ほかの人が書いた返信も一緒に消えます。禁止することに当てはまる書き込みは、運営者が予告なく削除することがあります。繰り返す場合は、アカウントを停止することがあります。
        </PolicyText>
      </>
    ),
  },
  {
    id: "copyright",
    title: "記事の著作権",
    content: (
      <PolicyText>
        記事の文章と画像の著作権は、ことわりがない限り運営者にあります。引用するときは、出典としてページへのリンクを付けてください。記事へのリンクは自由です。
      </PolicyText>
    ),
  },
  {
    id: "leave",
    title: "退会",
    content: (
      <>
        <PolicyText>
          退会したいときは、登録したメールアドレスから、
          <PolicyLink href="/contact">お問い合わせ</PolicyLink>か{" "}
          <PolicyLink href={MAIL_TO}>{email}</PolicyLink>{" "}
          に連絡してください。本人であることを確かめてから、運営者が手作業でアカウントを削除します。
        </PolicyText>
        <PolicyText>
          書き込みは、書いた人の名前が分からない形にして残すことがあります。書き込みも消したいときは、退会の連絡に書き添えてください。
        </PolicyText>
        <PolicyText>
          将来は、サイトの画面から自分で退会できる機能を追加する予定です。
        </PolicyText>
      </>
    ),
  },
  {
    id: "disclaimer",
    title: "免責",
    content: (
      <>
        <PolicyText>
          記事の内容は、できるだけ正確に書くようにしていますが、正しさや最新であることを保証するものではありません。
        </PolicyText>
        <PolicyText>
          このサイトは、予告なく内容を変えたり、止まったりすることがあります。このサイトを使って生じた損害について、運営者は、故意または重大な過失がある場合を除き、責任を負いません。
        </PolicyText>
      </>
    ),
  },
  {
    id: "change",
    title: "規約の変更",
    content: (
      <PolicyText>
        機能の追加などに合わせて、この規約を変えることがあります。変えるときは、変更する内容と始まる日を、先にこのページでお知らせします。
      </PolicyText>
    ),
  },
  {
    id: "law",
    title: "準拠法",
    content: (
      <PolicyText>この規約は、日本の法律にもとづいて解釈します。</PolicyText>
    ),
  },
];

export default function TermsPage() {
  return (
    <PolicyPage
      title={title}
      titleEn={titleEn}
      lead={lead}
      sections={SECTIONS}
      next={{ label: "プライバシーポリシーを見る", href: "/privacy" }}
    />
  );
}
