// The two source-quality fighters are individual lazy assets, not members of the old packs or face sheets.
import models from './sourceQualityModels.json';

export const SOURCE_QUALITY_MODELS = models;
export const sourceQualityModel = (id: string) => SOURCE_QUALITY_MODELS.find((model) => model.id === id);
export const sourceQualityPortrait = (cell: number) =>
  SOURCE_QUALITY_MODELS.find((model) => model.cell === cell)?.portrait;
