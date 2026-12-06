export interface ProductCardSnapshot {
  id: string;
  name: string;
  benefitSummary: string;
  cautions: string[];
  benefitTags?: string[];
  suitableFor?: string[];
}
