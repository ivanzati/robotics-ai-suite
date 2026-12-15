// SPDX-FileCopyrightText: (C) 2026 Intel Corporation
// SPDX-License-Identifier: Apache-2.0

export type Domain = { label: string; tag: string };
export type Chipset = { label: string; alias: string };

// Runtime configuration sourced from docusaurus `customFields`. `token` is only
// set to reach a private staging org during testing; production is public and
// tokenless.
export type HfConfig = {
  org: string;
  token: string | null;
  catalogTag: string;
  domains: Domain[];
  chipsets: Chipset[];
};

export type RelatedModel = {
  slug: string;
  label?: string;
  reason?: string;
};

export type ModelLinks = {
  huggingface?: string;
  github?: string;
  paper?: string;
};

export type BenchmarkMetric = {
  name: string;
  value: number;
  unit: string;
};

export type BenchmarkEntry = {
  domain: string;
  category: string[];
  task: string;
  model: string;
  slug: string;
  hardware: string;
  metrics: BenchmarkMetric[];
};

export type Model = {
  slug: string;
  name: string;
  subtitle?: string;
  category: string;
  order?: number;
  chipsets: string[];
  primaryType?: string;
  secondaryTypes: string[];
  license?: string;
  size?: string;
  releaseDate?: string;
  datasets?: string;
  keyNovelty: string;
  description: string;
  quickStart: string;
  relatedModels: string[];
  overviewSvg?: string;
  detailedSvg?: string;
  modelGalleryId?: string;
  taskImage?: string;
  thumbnail: string;
  hasDiagrams: boolean;
  links: ModelLinks;
  pipelineTag?: string;
  precision?: string;
  tags?: string[];
  hasCustomImage: boolean;
  architecture?: string;
};

// Card metadata carried inline on the models list/detail responses. Keys mirror
// the model-card YAML front matter pushed to each Hugging Face repo.
export type CardData = {
  title?: string;
  subtitle?: string;
  category?: string;
  description?: string;
  base_model?: string | string[];
  order?: number;
  primary_type?: string;
  secondary_types?: string[];
  license?: string;
  size?: string;
  release_date?: string;
  datasets?: string;
  key_novelty?: string;
  image_overview?: string;
  image_detailed?: string;
  task_image?: string;
  thumbnail?: string;
  related_models?: RelatedModel[];
  paper?: string;
  code?: string;
  model_gallery_id?: string;
};

export type HfModel = {
  id: string;
  tags?: string[];
  pipeline_tag?: string;
  cardData?: CardData;
};

export type IndexModelDTO = {
  id: string;
  huggingface_url: string;
  pipeline_tag: string;
  category: string[];
  license: string;
  base_model: string[];
  library_name: string;
  likes: number;
};

export type IndexModel = {
  id: string;
  likes: number;
  domain: string;
  license: string;
  category: string[];
  baseModel: string[];
  modelType: string;
  pipelineTag: string;
  libraryName: string;
  queryDomain: string;
  huggingfaceUrl: string;
};

export type IndexModelDetailsDTO = {
  header: {
    id: string;
    huggingface_url: string;
    pipeline_tag: string;
    collection: string[];
    category: string[];
    license: string;
    license_link: string;
    base_model: string[];
    likes: number;
  };
  payload: string;
};

export type IndexModelDetails = {
  id: string;
  likes: number;
  payload: string;
  license: string;
  category: string[];
  baseModel: string[];
  collection: string[];
  pipelineTag: string;
  licenseLink: string;
  huggingfaceUrl: string;
  modelGalleryId?: string;
};

export const getDomainAndModelType = (model: IndexModelDTO) => {
  const [domain, modelType] = model.category[0]?.split("/") ?? ["", ""];
  const queryDomain = domain.toLowerCase().replace(/ /g, "-");

  return { domain, modelType, queryDomain };
};
