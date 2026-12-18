// Class-to-message table. DRAFT: general reference wording written as a
// placeholder. Chapter 3 requires agricultural personnel to review and approve
// this content (and its sources) for local relevance before deployment.
// Keys must match the class names in models/models.json exactly.

export const RECOMMENDATIONS_STATUS = 'DRAFT - not yet reviewed by agricultural personnel';

export const RECOMMENDATIONS = {
  'Healthy': {
    pathogen: 'None detected among the eleven target problems.',
    symptoms: 'No visible symptoms of the supported diseases, pest damage or snail eggs in the scanned area.',
    conditions: '-',
    management: 'Continue routine field monitoring. Check other leaves and plants, since only one leaf area was assessed.',
  },
  'Bacterial Leaf Blight': {
    pathogen: 'Bacterium Xanthomonas oryzae pv. oryzae.',
    symptoms: 'Water-soaked to yellowish streaks that start at the leaf tip or edges and turn straw-white, often with wavy margins.',
    conditions: 'Warm, humid weather, strong wind and rain that wound leaves, flooded fields and heavy nitrogen use.',
    management: 'Use resistant varieties, avoid excess nitrogen, keep fields and bunds clean, drain properly and avoid wounding plants. Report spread to the municipal agriculture office.',
  },
  'Sheath Blight': {
    pathogen: 'Fungus Rhizoctonia solani.',
    symptoms: 'Oval, greenish-grey lesions on the leaf sheath near the water line that enlarge and turn whitish with brown borders.',
    conditions: 'Dense planting, high humidity, warm temperature and high nitrogen.',
    management: 'Use proper plant spacing, balanced fertilizer, remove weeds and infected stubble. Apply fungicide only as advised by agricultural personnel.',
  },
  'Leaf Blast': {
    pathogen: 'Fungus Magnaporthe oryzae (Pyricularia oryzae).',
    symptoms: 'Spindle or diamond-shaped spots with grey or whitish centres and brown margins.',
    conditions: 'Long leaf wetness or dew, cool nights, high nitrogen and drought-stressed plants.',
    management: 'Use resistant varieties, split nitrogen application, avoid water stress and remove infected residue. Apply fungicide only as advised by agricultural personnel.',
  },
  'Leaf Scald': {
    pathogen: 'Fungus Microdochium oryzae (Monographella albescens).',
    symptoms: 'Lesions from the leaf tip or edges with alternating light tan and dark brown bands (zonate pattern).',
    conditions: 'Wet weather, dense canopy and high nitrogen.',
    management: 'Use balanced fertilizer, good spacing and residue management. Ask agricultural personnel before using fungicide.',
  },
  'Brown Spot': {
    pathogen: 'Fungus Bipolaris oryzae (Cochliobolus miyabeanus).',
    symptoms: 'Oval brown spots with grey or light centres, often with a yellow halo.',
    conditions: 'Poor or nutrient-deficient soil (for example low potassium or silicon) and drought stress.',
    management: 'Improve soil fertility, use clean or treated seed and resistant varieties, and avoid water stress. Ask agricultural personnel for local advice.',
  },
  'Tungro': {
    pathogen: 'Rice tungro bacilliform and spherical viruses, spread by green leafhoppers.',
    symptoms: 'Yellow to orange-yellow leaves starting from the tip, stunted plants and fewer tillers.',
    conditions: 'Many green leafhoppers, nearby infected plants or ratoons, and staggered planting.',
    management: 'Remove and destroy infected plants, plow under stubble, plant resistant varieties and synchronize planting. Ask agricultural personnel about leafhopper control.',
  },
  'Rice Hispa': {
    pathogen: 'Insect pest: rice hispa beetle (Dicladispa armigera).',
    symptoms: 'White parallel streaks where adults scrape the leaf, and whitish blotches from larvae mining inside the leaf.',
    conditions: 'Heavy nitrogen, dense young crop and grassy weeds near the field.',
    management: 'Clip and destroy infested leaf tips, remove grassy weeds and avoid excess nitrogen. Ask agricultural personnel before using insecticide.',
  },
  'Bacterial Leaf Streak': {
    pathogen: 'Bacterium Xanthomonas oryzae pv. oryzicola.',
    symptoms: 'Narrow, dark-green to translucent streaks between leaf veins that turn yellow-orange to brown, often with tiny amber droplets.',
    conditions: 'Warm, humid weather with wind and rain, and wounded leaves.',
    management: 'Use clean seed and resistant varieties, balance nitrogen, avoid wounding plants and remove infected stubble. Report spread to the municipal agriculture office.',
  },
  'Narrow Brown Spot': {
    pathogen: 'Fungus Cercospora janseana (Sphaerulina oryzina).',
    symptoms: 'Short, narrow, brown linear spots parallel to the leaf veins.',
    conditions: 'Low potassium, late crop stages and warm, humid weather.',
    management: 'Use balanced fertilizer with enough potassium and resistant varieties. Ask agricultural personnel before using fungicide.',
  },
  'Golden Apple Snail': {
    pathogen: 'Pest: golden apple snail (Pomacea canaliculata); the scan shows its bright pink egg clusters.',
    symptoms: 'Pink egg masses on stems, stakes or bunds; missing or cut young seedlings in flooded areas.',
    conditions: 'Flooded fields, especially in the first weeks after transplanting or direct seeding.',
    management: 'Hand-pick snails and crush pink eggs, place stakes to collect eggs, drain the field briefly, and put screens on water inlets. Ask agricultural personnel before using molluscicide.',
  },
  'Stem Borer Damage': {
    pathogen: 'Insect pest: rice stem borers (for example yellow stem borer, Scirpophaga incertulas).',
    symptoms: 'Dead, dried central shoot on young plants (deadheart), or white empty panicles at heading (whitehead).',
    conditions: 'Moth flights near planting time and stubble left from the last crop.',
    management: 'Destroy stubble after harvest, collect egg masses, pull out deadhearts, and plant in sync with neighbours. Ask agricultural personnel before using insecticide.',
  },
};

export const UNCERTAIN_EXPLANATION = 'The model score was below the validated threshold, or the image did not meet the quality rules. The plant may also show a condition outside the twelve supported categories. This app cannot identify unknown diseases or pests.';
export const SCORE_NOTE = 'The percentage is the model\u2019s score for this class. It is not disease severity and not a confirmed diagnosis.';
