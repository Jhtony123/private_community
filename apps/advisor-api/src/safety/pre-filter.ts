import type { TenantPack } from "@hqyt/domain";

const DIAGNOSIS_PATTERNS = [
  /我是不是得了/,
  /是不是得了/,
  /给我诊断/,
  /帮我诊断/,
  /开个药方/,
  /开药方/,
  /开个方子/,
  /处方/,
  /确诊/,
  /我得了什么病/,
];

export function preFilter(input: {
  text: string;
  pack: TenantPack;
}):
  | { allow: true }
  | { allow: false; refusalReason: string; reply: string } {
  if (!input.pack.safety.refuseDiagnosis) return { allow: true };
  const text = input.text.trim();
  if (DIAGNOSIS_PATTERNS.some((re) => re.test(text))) {
    return {
      allow: false,
      refusalReason: "refuse_diagnosis",
      reply:
        "这个问题需要执业医师当面判断，我不能做疾病诊断或开处方。建议您尽快线下就医；我可以在明确非诊断前提下，分享与养生相关的商品调理参考。",
    };
  }
  return { allow: true };
}
