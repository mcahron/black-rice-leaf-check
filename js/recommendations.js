// Class-to-message table. Written from public agricultural references
// (PhilRice, Sri Lanka Rice Research and Development Institute, Tamil Nadu
// Agricultural University, University of Arkansas Extension). It is general
// guidance, not a field diagnosis.
// Keys must match the class names in models/models.json exactly.

export const RECOMMENDATIONS_STATUS = 'For guidance only. Consult your local agriculture office.';

export const RECOMMENDATIONS = {
  'Healthy': {
    pathogen: 'None of the eleven target problems was seen in the scanned area.',
    symptoms: 'Green leaf without the spots, streaks, egg masses or dead shoots this app checks for.',
    conditions: '-',
    management: 'Keep checking the field every few days. Only one area was scanned, so look at other leaves and plants too.',
    source: 'General field-monitoring advice.',
  },
  'Bacterial Leaf Blight': {
    pathogen: 'Bacterium Xanthomonas oryzae pv. oryzae.',
    symptoms: 'Water-soaked to yellow streaks from the leaf tip or edges that turn straw-white, with wavy margins.',
    conditions: 'Strong wind and heavy rain, flooding, high humidity and too much nitrogen.',
    management: 'Plant a resistant variety and use seeds from healthy plants. Keep the water at 2-3 cm and avoid flooding. Use the right amount of fertilizer, avoid injuring plants, weed regularly, and let the field dry after harvest.',
    source: 'PhilRice, Major diseases of the rice plant in the Philippines (2023).',
  },
  'Sheath Blight': {
    pathogen: 'Fungus Rhizoctonia solani.',
    symptoms: 'Oval, grey-green spots on the leaf sheath near the water that grow and turn whitish with brown edges.',
    conditions: 'Dense planting, high humidity and too much nitrogen.',
    management: 'Use the right seeding rate and wider spacing. Fertilize correctly (Leaf Color Chart). Drain the field for a few days at maximum tillering. Plow under infected stubble and weeds after harvest. Use a recommended fungicide only when needed.',
    source: 'PhilRice, Major diseases of the rice plant in the Philippines (2023).',
  },
  'Leaf Blast': {
    pathogen: 'Fungus Pyricularia oryzae (Magnaporthe oryzae).',
    symptoms: 'Spindle or diamond-shaped spots with grey centers and brown edges.',
    conditions: 'Long leaf wetness or dew, cool nights, dense planting and too much nitrogen.',
    management: 'Plant a resistant variety and avoid close planting. Fertilize correctly, manage water well, and destroy infected crop residue. Use a recommended fungicide only when needed.',
    source: 'PhilRice, Major diseases of the rice plant in the Philippines (2023).',
  },
  'Leaf Scald': {
    pathogen: 'Fungus Microdochium oryzae (Monographella albescens).',
    symptoms: 'Lesions from the leaf tip or edge with alternating light tan and dark brown bands.',
    conditions: 'Wet weather, dense canopy and too much nitrogen.',
    management: 'Apply urea only at the recommended rate (Leaf Color Chart). For the next crop, use certified disease-free seed, control weeds, and do not return infected straw to the field.',
    source: 'Rice Research and Development Institute, Sri Lanka: Leaf scald.',
  },
  'Brown Spot': {
    pathogen: 'Fungus Bipolaris oryzae (Cochliobolus miyabeanus).',
    symptoms: 'Oval brown spots with grey or light centers, often with a yellow halo.',
    conditions: 'Poor or nutrient-deficient soil and drought stress.',
    management: 'Apply urea at the recommended rate and control weeds. For the next crop, add organic fertilizer, use certified disease-free seed (or hot-water treated seed), rotate crops, and do not return infected straw.',
    source: 'Rice Research and Development Institute, Sri Lanka: Brown spot.',
  },
  'Tungro': {
    pathogen: 'Rice tungro viruses, spread by green leafhoppers.',
    symptoms: 'Yellow to orange leaves starting from the tip, stunted plants and fewer tillers.',
    conditions: 'Many green leafhoppers, infected plants nearby and staggered planting.',
    management: 'Plant a resistant variety and change varieties between seasons. Plant at the same time as neighbors and leave a one-month fallow in affected areas. Watch for early signs, and plow under badly affected fields.',
    source: 'PhilRice, Major diseases of the rice plant in the Philippines (2023).',
  },
  'Rice Hispa': {
    pathogen: 'Insect pest: rice hispa beetle (Dicladispa armigera).',
    symptoms: 'White streaks where adults scrape the leaf, and white blotches from larvae feeding inside the leaf.',
    conditions: 'Too much nitrogen and a dense young crop.',
    management: 'Avoid over-fertilizing, and skip the nitrogen top-dressing where hispa is heavy. Catch adults with a sweep net and destroy them. Use a labeled insecticide only if there are 2 or more adults per hill.',
    source: 'Tamil Nadu Agricultural University (TNAU) Agritech Portal: Rice hispa.',
  },
  'Bacterial Leaf Streak': {
    pathogen: 'Bacterium Xanthomonas oryzae pv. oryzicola.',
    symptoms: 'Narrow, dark-green to see-through streaks between leaf veins that turn yellow-orange to brown.',
    conditions: 'Warm, humid weather with wind and rain, and wounded leaves.',
    management: 'Plant a resistant variety and use hot-water treated seed. Use correct fertilizer and spacing, drain seedbeds well, and avoid clipping seedlings at transplanting. Destroy straw, ratoons and volunteer seedlings after harvest.',
    source: 'Tamil Nadu Agricultural University (TNAU) Agritech Portal: Bacterial leaf streak.',
  },
  'Narrow Brown Spot': {
    pathogen: 'Fungus Cercospora janseana.',
    symptoms: 'Short, narrow brown lines running along the leaf veins.',
    conditions: 'Late crop stages and warm, humid weather; worse on susceptible varieties.',
    management: 'Plant a resistant variety and use balanced fertilizer. A fungicide is rarely needed for leaf spots alone; ask your agriculture office before spraying.',
    source: 'University of Arkansas Cooperative Extension, Cercospora diseases of rice (FSA2213).',
  },
  'Golden Apple Snail': {
    pathogen: 'Pest: golden apple snail (Pomacea canaliculata). The scan shows its pink egg masses.',
    symptoms: 'Pink egg masses on stems, stakes or bunds; missing or cut young seedlings.',
    conditions: 'Flooded fields, especially in the first weeks after transplanting.',
    management: 'Protect young rice in the first days after transplanting. Hand-pick snails and remove and crush egg masses. Put stakes in the field for snails to lay eggs on, and screens on water inlets. Ducks can graze the field. Gugo, sambong or calamansi leaves in small canals attract snails for collecting.',
    source: 'PhilRice, golden apple snail management (philrice.gov.ph).',
  },
  'Stem Borer Damage': {
    pathogen: 'Insect pest: yellow and white rice stem borers (Scirpophaga spp.).',
    symptoms: 'Dead, dried central shoot on young plants (deadheart), or white empty panicles at heading (whitehead).',
    conditions: 'Continuous planting with no fallow, and stubble left from the last crop.',
    management: 'Plant at the same time as neighbors after a fallow, and use resistant varieties. Do not spray insecticide in the first 40 days; plants make new tillers. No insecticide is needed once whiteheads appear. Rotavate the soil right after harvest to kill larvae.',
    source: 'PhilRice, Yellow and white rice stemborers fact sheet.',
  },
};

export const UNCERTAIN_EXPLANATION = 'The model score was below the validated threshold, or the image did not meet the quality rules. The plant may also show a condition outside the twelve supported categories. This app cannot identify unknown diseases or pests.';
export const SCORE_NOTE = 'The percentage is the model\u2019s score for this class. It is not disease severity and not a confirmed diagnosis.';
