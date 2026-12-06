export type Product = {
  id: string;
  name: string;
  monogram: string;
  pitch: string;
  benefits: string[];
  suitableFor: string[];
  cautions: string[];
  usage: string;
};

export const SAMPLE_PROMPTS = [
  "最近睡眠浅",
  "想了解调理脾胃",
  "给长辈选滋补礼盒",
] as const;

export const MOCK_PRODUCTS: Product[] = [
  {
    id: "sleep-paste",
    name: "安神膏方（示意）",
    monogram: "安",
    pitch: "以酸枣仁、茯苓等传统思路配制，适合熬夜后浅眠调理参考。",
    benefits: ["安神助眠", "缓和心绪"],
    suitableFor: ["轻压力人群"],
    cautions: ["孕妇慎用", "勿与安眠药同服"],
    usage: "每日 1–2 次，温水冲服；连续服用前请咨询药师。",
  },
  {
    id: "dendrobium",
    name: "铁皮枫斗晶（示意）",
    monogram: "斛",
    pitch: "铁皮石斛精制颗粒，日常养阴生津的轻滋补选择。",
    benefits: ["养阴生津", "口干缓解"],
    suitableFor: ["办公室轻养生"],
    cautions: ["感冒发热暂停", "脾胃虚寒少用"],
    usage: "开水冲泡，每日 1–2 袋；忌浓茶同服。",
  },
  {
    id: "gift-box",
    name: "人参阿胶浆礼盒（示意）",
    monogram: "礼",
    pitch: "面向长辈的中档滋补礼盒示意款，强调稳健而非猛补。",
    benefits: ["气血调养", "节日礼赠"],
    suitableFor: ["中老年送礼"],
    cautions: ["高血压者慎用人参", "糖尿病者注意糖分"],
    usage: "按说明书用量；慢性病患者先咨询医师。",
  },
];

export function buildAdvice(prompt: string) {
  return {
    userText: prompt,
    paragraphs: [
      "听您说最近睡眠偏浅，先从作息与心神两方面缓一缓。夜间少饮浓茶与咖啡，睡前一小时放下屏幕，再配合可安神、生津的日常滋补方向。",
      "下面几款为目录示意推荐，请同时查看「使用注意」。若有慢性病、正在服药或症状加重，请线下问诊，勿自行当作处方。",
    ],
    products: MOCK_PRODUCTS,
  };
}

export const DISCLAIMER =
  "以上为养生参考，不能替代执业医师诊断或处方。紧急情况请就医。";
