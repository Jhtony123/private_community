import type { ProductCardSnapshot, TenantPack } from "@hqyt/domain";

const CLAIM_HINTS =
  /推荐|适合|调理|膏方|茶|胶囊|浆|粉|糕|贴|石斛|阿胶|人参|安神|健脾/;

export function postFilter(input: {
  draftText: string;
  productCards: ProductCardSnapshot[];
  toolWasCalled: boolean;
  pack: TenantPack;
}): {
  text: string;
  productCards: ProductCardSnapshot[];
  safety: { disclaimer: string; refused?: boolean; refusalReason?: string };
} {
  const disclaimer = input.pack.brand.disclaimer;
  let text = input.draftText.trim();
  let productCards = input.productCards;
  let refused: boolean | undefined;
  let refusalReason: string | undefined;

  const makesClaims = CLAIM_HINTS.test(text);
  const grounded =
    input.toolWasCalled && productCards.length > 0;

  if (
    input.pack.safety.requireToolGrounding &&
    makesClaims &&
    !grounded
  ) {
    text =
      "我暂时无法给出有依据的商品建议。请换个养生方向再问一次，或稍后再试。";
    productCards = [];
    refused = true;
    refusalReason = "ungrounded_claims";
  }

  if (
    input.pack.safety.alwaysAppendDisclaimer &&
    !text.includes(disclaimer)
  ) {
    text = `${text}\n\n${disclaimer}`;
  }

  return {
    text,
    productCards,
    safety: { disclaimer, refused, refusalReason },
  };
}
