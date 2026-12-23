// The four-lepton events of CERN Open Data record 5200, one file per kind and year.
export const FOUR_LEPTON_FILES = ["2e2mu", "4e", "4mu"].flatMap((kind) => [2011, 2012].map((year) => `data/cms-5200/${kind}_${year}.csv`));
