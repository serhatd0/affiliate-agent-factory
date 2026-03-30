/**
 * Content Cluster Builder: build article outline per keyword.
 * Deterministic - generates outline from keyword intent.
 */

function slugify(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}
import type { NormalizedProduct, SourceInfo } from "../source/types.js";
import type {
  ContentCluster,
  ClusterArticleOutline,
  KeywordCluster,
  InternalLinkSlotRef,
} from "./types.js";

const INTENT_SECTIONS: Record<string, string[]> = {
  "en-iyi": ["Giriş", "Öne Çıkan Modeller", "Karşılaştırma Tablosu", "Detaylı İncelemeler", "Kim Hangi Modeli Almalı", "Bu Modelleri Nasıl Seçtik", "Sonuç"],
  tavsiyeler: ["Giriş", "Tavsiye Edilen Modeller", "Karşılaştırma", "Kim Hangi Modeli Almalı", "Satın Alırken Yapılan Hatalar", "Sonuç"],
  "fiyat-performans": ["Giriş", "Fiyat-Performans Önerileri", "Karşılaştırma Tablosu", "Bütçeye Göre Seçim", "Sonuç"],
  "use-case": ["Giriş", "Önerilen Modeller", "Kullanım Senaryoları", "Karşılaştırma", "Sonuç"],
  karsilastirma: ["Giriş", "Karşılaştırma Tablosu", "Detaylı Karşılaştırma", "Hangisi Sizin İçin?", "Sonuç"],
  general: ["Giriş", "Öne Çıkan Modeller", "Karşılaştırma Tablosu", "Detaylı İncelemeler", "Sonuç"],
  /** Tek ürün: karşılaştırma yerine bu tipler kullanılır */
  inceleme: ["Giriş", "Ürün Özeti", "Teknik Özellikler", "Artılar ve Eksiler", "Kimler İçin Uygun", "Sonuç"],
  "kullanim-rehberi": ["Giriş", "Ürün Özeti", "Kurulum ve Kullanım", "İpuçları ve Öneriler", "Sık Sorulan Sorular", "Sonuç"],
  "alinir-mi": ["Giriş", "Ürün Özeti", "Artılar ve Eksiler", "Değer mi?", "Kimler Almalı", "Sonuç"],
  "kimler-icin": ["Giriş", "Ürün Özeti", "Kimler İçin Uygun", "Kimler İçin Uygun Değil", "Alternatif Öneriler", "Sonuç"],
};

const EN_SECTIONS: Record<string, string[]> = {
  "en-iyi": ["Introduction", "Top Picks", "Comparison Table", "Detailed Reviews", "Who Should Buy What", "How We Chose", "Conclusion"],
  tavsiyeler: ["Introduction", "Recommended Models", "Comparison", "Who Should Buy What", "Conclusion"],
  "fiyat-performans": ["Introduction", "Best Value Picks", "Comparison Table", "Budget Guide", "Conclusion"],
  "use-case": ["Introduction", "Recommended Models", "Use Cases", "Comparison", "Conclusion"],
  karsilastirma: ["Introduction", "Comparison Table", "Detailed Comparison", "Which Is Right for You?", "Conclusion"],
  general: ["Introduction", "Top Picks", "Comparison Table", "Detailed Reviews", "Conclusion"],
  /** Single product: use these instead of comparison */
  inceleme: ["Introduction", "Product Summary", "Technical Specs", "Pros and Cons", "Who Is It For", "Conclusion"],
  "kullanim-rehberi": ["Introduction", "Product Summary", "Setup and Usage", "Tips and Recommendations", "FAQ", "Conclusion"],
  "alinir-mi": ["Introduction", "Product Summary", "Pros and Cons", "Is It Worth It?", "Who Should Buy", "Conclusion"],
  "kimler-icin": ["Introduction", "Product Summary", "Who Is It For", "Who It's Not For", "Alternative Options", "Conclusion"],
};

export interface ContentClusterBuilderInput {
  keywordCluster: KeywordCluster;
  products: NormalizedProduct[];
  sourceInfo: SourceInfo;
  currentYear?: string;
  interlinkPerArticle?: number;
}

/**
 * Build content cluster from keyword cluster.
 */
export function buildContentCluster(input: ContentClusterBuilderInput): ContentCluster {
  const {
    keywordCluster,
    products,
    sourceInfo,
    currentYear = new Date().getFullYear().toString(),
    interlinkPerArticle = 3,
  } = input;

  const isTr = sourceInfo.language === "tr";
  const productNames = products.map((p) => p.display_title ?? p.canonical_name).filter(Boolean);

  const articles: ClusterArticleOutline[] = [];
  const clusterMap: Record<string, string> = {};

  for (let i = 0; i < keywordCluster.keywords.length; i++) {
    const item = keywordCluster.keywords[i];
    const slug = slugify(item.keyword);
    clusterMap[item.keyword] = `/${slug}`;
    clusterMap[slug] = `/${slug}`;
  }

  for (let i = 0; i < keywordCluster.keywords.length; i++) {
    const item = keywordCluster.keywords[i];

    const sections = (isTr ? INTENT_SECTIONS : EN_SECTIONS)[item.intent] ?? (isTr ? INTENT_SECTIONS.general : EN_SECTIONS.general);
    const sectionsWithProducts = sections.map((heading) => ({
      heading,
      productNames: heading.includes("İncelemeler") || heading.includes("Reviews") || heading.includes("Modeller") || heading.includes("Picks") ? productNames : undefined,
    }));

    const otherKeywords = keywordCluster.keywords
      .filter((_, j) => j !== i)
      .slice(0, interlinkPerArticle);

    const internalLinkSlots: InternalLinkSlotRef[] = otherKeywords.map((k, idx) => ({
      type: "related-buying-guide",
      slotId: `cluster-${idx}`,
      placeholder: `{{internal_link:cluster-${idx}}}`,
      targetKeyword: k.keyword,
      targetSlug: slugify(k.keyword),
    }));

    articles.push({
      keyword: item.keyword,
      suggestedTitle: item.keyword,
      sections: sectionsWithProducts,
      internalLinkSlots,
    });
  }

  return { articles, clusterMap };
}

/** Tek ürün için karşılaştırma yerine: inceleme, kullanım rehberi, alınır mı, kimler için */
export const SINGLE_PRODUCT_INTENTS = [
  { intent: "inceleme", suffixTr: "inceleme", suffixEn: "review" },
  { intent: "kullanim-rehberi", suffixTr: "kullanım rehberi", suffixEn: "usage guide" },
  { intent: "alinir-mi", suffixTr: "alınır mı", suffixEn: "worth it" },
  { intent: "kimler-icin", suffixTr: "kimler için uygun", suffixEn: "who is it for" },
] as const;

export interface SingleProductClusterInput {
  productName: string;
  sourceInfo: SourceInfo;
}

/**
 * Tek ürün için 4 makale tipi: inceleme, kullanım rehberi, alınır mı, kimler için.
 * Karşılaştırma üretilmez.
 */
export function buildSingleProductContentCluster(input: SingleProductClusterInput): ContentCluster {
  const { productName, sourceInfo } = input;
  const isTr = sourceInfo.language === "tr";
  const articles: ClusterArticleOutline[] = [];
  const clusterMap: Record<string, string> = {};

  for (const { intent, suffixTr, suffixEn } of SINGLE_PRODUCT_INTENTS) {
    const keyword = isTr ? `${productName} ${suffixTr}` : `${productName} ${suffixEn}`;
    const slug = slugify(keyword);
    clusterMap[keyword] = `/${slug}`;
    clusterMap[slug] = `/${slug}`;

    const sections = (isTr ? INTENT_SECTIONS : EN_SECTIONS)[intent] ?? (isTr ? INTENT_SECTIONS.inceleme : EN_SECTIONS.inceleme);
    const sectionsWithProducts = sections.map((heading) => ({
      heading,
      productNames: [productName],
    }));

    const otherKeywords = SINGLE_PRODUCT_INTENTS.filter((s) => s.intent !== intent).map((s) =>
      isTr ? `${productName} ${s.suffixTr}` : `${productName} ${s.suffixEn}`
    );
    const internalLinkSlots: InternalLinkSlotRef[] = otherKeywords.slice(0, 3).map((kw, idx) => ({
      type: "related-buying-guide",
      slotId: `cluster-${idx}`,
      placeholder: `{{internal_link:cluster-${idx}}}`,
      targetKeyword: kw,
      targetSlug: slugify(kw),
    }));

    articles.push({
      keyword,
      suggestedTitle: keyword,
      sections: sectionsWithProducts,
      internalLinkSlots,
    });
  }

  return { articles, clusterMap };
}
