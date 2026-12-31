/** フッターにアイコンを出すサービス。増やすときはFooterのICON_MAPにもアイコンを足す */
export type AccountService = "X" | "Qiita" | "GitHub";

const FOOTER_ACCOUNTS: {
  service: AccountService;
  handle: string;
  href: string;
}[] = [
  { service: "X", handle: "@TAKUO2000", href: "https://x.com/TAKUO2000" },
  {
    service: "Qiita",
    handle: "@TAKUO2000",
    href: "https://qiita.com/TAKUO2000",
  },
  {
    service: "GitHub",
    handle: "@TAKUO2000",
    href: "https://github.com/TAKUO2000",
  },
];

/** Worksのページに載せる制作物。上から順に並べる */
export interface Work {
  name: string;
  /** public からのパス。横 2560 × 縦 1520 の画像 */
  image: string;
  imageAlt: string;
  /**
   * md以上で、画像を横長の枠（12:5）にどう収めるか。
   * cover は上下を切る。contain は画像を全部見せ、余った左右を imageBgClassName の色で埋める
   */
  imageFit: "cover" | "contain";
  /** contain のときの、画像の外側の色。画像の地の色に合わせて、1枚の絵に見せる */
  imageBgClassName?: string;
  period: string;
  team: string;
  description: string;
  stack: string[];
  links: { label: string; href: string }[];
}

const WORKS: Work[] = [
  {
    name: "TAKUO_Log",
    image: "/works/takuo-log.png",
    imageAlt: "TAKUO_Log のトップページ",
    // 上下を切ると、指先とボタンが見切れる
    imageFit: "contain",
    imageBgClassName: "bg-background",
    period: "2026年5月〜",
    team: "個人開発",
    description:
      "このサイトです。読んだ本と学んだ技術を書き残すブログで、記事の作成・編集、画像のアップロード、会員登録、いいねの機能を、設計からインフラの構築まで一人で作っています。",
    stack: [
      "Next.js",
      "TypeScript",
      "Laravel",
      "PHP",
      "MySQL",
      "AWS",
      "Terraform",
      "Three.js",
    ],
    links: [
      { label: "GitHub", href: "https://github.com/TAKUO2000/portfolio-site" },
    ],
  },
  {
    name: "hanasu",
    image: "/works/hanasu.png",
    imageAlt: "hanasu のロゴ",
    imageFit: "cover",
    period: "2026年9月",
    team: "チーム開発（3人・ハッカソン）",
    description:
      "面接の練習ができるアプリです。AIの面接官と声で会話し、その録音を文字に起こして、話す速さ・つなぎ言葉（「えー」など）の多さ・話の組み立てを分析し、評価とアドバイスを返します。",
    stack: [
      "Next.js",
      "TypeScript",
      "FastAPI",
      "Python",
      "AWS",
      "Amazon Bedrock",
      "Terraform",
    ],
    links: [],
  },
];

/** 記事のカテゴリの説明（Aboutのページ）。id は API のカテゴリの id（colorsData・CategoryBox と同じ） */
export interface CategoryIntro {
  id: number;
  name: string;
  /** 英字の小さな添え書き */
  label: string;
  description: string;
  examples: string;
}

/** 資格。取得予定のものは planned にする（見た目を変える） */
export interface Certification {
  name: string;
  /** 取得した時期。年月のほか「工業高校在学中」のような書き方もできる */
  date: string;
  planned?: boolean;
}

/** 経歴。古い順に並べる */
export interface CareerItem {
  year: string;
  /** 「5月」のように月だけ。続いているものは「4月〜」 */
  month: string;
  place: string;
  text: string;
  /** 今も続いているもの（年表の最後に印を付ける） */
  current?: boolean;
}

export const SITE_DATA = {
  title: "TAKUO_Log",
  // 検索結果に出る説明文（meta description）。画面には出さない。
  // 「TAKUO Log」「ブログ」と分けた表記でも検索に掛かるよう、文中に入れている
  description:
    "TAKUO Log（TAKUO_Log）は、TAKUO2000のブログです。読んだ本と、学んだ技術を書き残しています。",
  // サイト名の別の書き方。構造化データ（WebSiteのalternateName）で検索エンジンに伝える
  alternateNames: [
    "TAKUO Log",
    "takuolog",
    "TAKUO's Blog",
    "takuoblog",
    "takuosblog",
  ],

  aboutSite: {
    title: ["About", "This Site"],
    description:
      "読んだ本のこと、手を動かして学んだ技術のこと、日々のちょっとした気づきなんかを書き残している場所です。あとで見返して、こんなこと考えてたなと思い出せるようにしています。",
    links: [{ label: "このサイトについて", href: "/about#site" }],
  },

  latestArticle: {
    title: "Latest Article",
    moreButtonHref: "/articles?sort=latest",
  },

  popularArticles: {
    title: "Popular Articles",
    moreButtonHref: "/articles?sort=popular",
  },

  aboutMe: {
    title: ["About", "TAKUO2000"],
    description:
      "普通のエンジニアです。仕事以外でも技術を触るのが好きで、気づいたら休日もコードを書いています。学んだことを忘れないようにここに書き残しています。あと右の犬は実家で飼っていた犬で名前は「チロ」って言います。",
    links: [
      { label: "プロフィール", href: "/about#me" },
      { label: "作ったもの", href: "/works" },
    ],
  },

  articles: {
    lead: "記事一覧ページです。",
  },

  works: {
    description:
      "TAKUO2000がこれまでに作ったものです。このブログ（TAKUO Log）や、ハッカソンで作った面接練習アプリなどを、使った技術と一緒に載せています。",
    lead: "これまでに作ったものです。",
    items: WORKS,
  },

  about: {
    description:
      "TAKUO Log（TAKUO_Log）と、運営しているTAKUO2000の紹介です。ブログの作りと記事のカテゴリ、プロフィール・資格・経歴を載せています。",
    lead: "このサイトと運営者の紹介ページです。",

    site: {
      lead: "読んだ本のこと、手を動かして学んだ技術のこと、日々のちょっとした気づきなんかを書き残している場所です。あとで見返して、こんなこと考えてたなと思い出せるようにしています。",
      name: "TAKUO_Log（TAKUO Log）です。TAKUO2000が個人で運営しているブログです。",
      build:
        "ブログの仕組みごと自分で作っています。画面はNext.js、APIはLaravel、サーバーはAWSで、設計から構築まで一人でやっています。",
      repositoryUrl: "https://github.com/TAKUO2000/portfolio-site",
    },

    categoriesLead:
      "記事は3つのカテゴリに分けています。記事一覧では、カテゴリで絞り込めます。",
    categories: [
      {
        id: 1,
        name: "技術",
        label: "TECH",
        description:
          "Web開発やインフラなど、手を動かして学んだ技術のことを書いています。つまずいたところと、どう解決したかが中心です。",
        examples: "例：Next.js・Laravel・AWS・Terraform",
      },
      {
        id: 2,
        name: "趣味",
        label: "HOBBY",
        description:
          "ゲームや読んだ本の感想など、仕事の外で楽しんでいることを書いています。",
        examples: "例：ゲーム・小説・日々の気づき",
      },
      {
        id: 3,
        name: "ビジネス",
        label: "BUSINESS",
        description:
          "ビジネス書から学んだことや、働き方・キャリアについて考えたことを書いています。",
        examples: "例：ビジネス書・働き方・キャリア",
      },
    ] satisfies CategoryIntro[],

    me: {
      // 自己紹介と、軽い自己PR。段落ごとに分ける
      intro: [
        "Webアプリケーションのバックエンドを中心に開発しているエンジニアです。Laravel（PHP）でのAPI開発、nginxの設定、DB設計といったバックエンド全般に関心を持って取り組んでいます。",
        "強みは、初めて触る領域の技術でも、自分で手を動かしながら素早くキャッチアップできる点です。本サイトでは、フロントエンド（Next.js）・バックエンド（Laravel）・インフラ（AWS・Terraform）の設計から構築までを一人で担当しました。",
        "現在はクラウドインフラの学習に注力しており、AWS 認定ソリューションアーキテクト – アソシエイトの取得を目指しています。また、電気電子工学科の出身であるため、電気回路についても基礎的な知識があります。モノづくりが好きで、業務外でも継続的に開発に取り組んでいます。",
      ],
      job: "Webアプリ バックエンドエンジニア",
      stack: [
        "TypeScript",
        "Next.js",
        "PHP",
        "Laravel",
        "AWS",
        "Terraform",
        "nginx",
        "MySQL",
        "Vercel",
        "Docker",
      ],
    },

    // 取得した順に並べる
    certifications: [
      { name: "第一種電気工事士", date: "工業高校在学中に取得" },
      { name: "基本情報技術者試験", date: "2025年5月 取得" },
      {
        name: "AWS 認定 ソリューションアーキテクト – アソシエイト（SAA）",
        date: "2027年1月",
        planned: true,
      },
    ] satisfies Certification[],

    career: [
      {
        year: "2024",
        month: "5月",
        place: "独学",
        text: "大学3年のときから、Web関連のプログラミングを独学で始める。",
      },
      {
        year: "2025",
        month: "4月",
        place: "卒業研究",
        text: "Python3・経済記事・Jupyter Notebook（Google Colab）・RoBERTaモデルを使って、円ドル為替の予測器を作り、その精度を測る研究に取り組む。",
      },
      {
        year: "2026",
        month: "3月",
        place: "工学院大学",
        text: "工学部 電気電子工学科を卒業。",
      },
      {
        year: "2026",
        month: "4月〜",
        place: "IT企業",
        text: "美術館の予約管理システムのバックエンドと、ハーネスの開発に取り組む。",
        current: true,
      },
    ] satisfies CareerItem[],
  },

  contact: {
    description:
      "TAKUO Log（TAKUO_Log）を運営しているTAKUO2000への問い合わせフォームです。仕事の相談、記事の感想や間違いの指摘などを送れます。",
    // 改行（\n）はそのまま画面に出す
    lead: "仕事の相談、記事の感想や間違いの指摘など、\n気軽に送ってください。",
  },

  // プライバシーポリシー（/privacy）と利用規約（/terms）。本文は、それぞれの page.tsx に書いている
  policies: {
    /** 制定日。規約を最初に公開した日で、文面を直しても変えない。null なら出さない */
    enactedOn: "2026年12月31日" as string | null,
    privacy: {
      title: "プライバシーポリシー",
      titleEn: "Privacy Policy",
      lead: "TAKUO_Log（このサイト）が、どんな情報を受け取り、何に使うかをまとめたページです。",
    },
    terms: {
      title: "利用規約",
      titleEn: "Terms of Use",
      lead: "TAKUO_Log（このサイト）を使うときの決まりです。会員登録をした時点で、この内容に同意したものとします。",
    },
  },

  footer: {
    name: "TAKUO2000",
    email: "contact@takuosblog.com",
    links: [
      { label: "お問い合わせ", href: "/contact" },
      { label: "プライバシーポリシー", href: "/privacy" },
      { label: "利用規約", href: "/terms" },
    ],
    accounts: FOOTER_ACCOUNTS,
  },
};
