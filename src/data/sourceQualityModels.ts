// Source-quality overrides are individual lazy assets, even for existing packed identities.
import models from './sourceQualityModels.json';

export const SOURCE_QUALITY_MODELS = models;
export const sourceQualityModel = (id: string) => SOURCE_QUALITY_MODELS.find((model) => model.id === id);
export const sourceQualityPortrait = (cell: number) =>
  SOURCE_QUALITY_MODELS.find((model) => model.cell === cell)?.portrait;
