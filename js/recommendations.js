// Class-to-message table. DRAFT: general reference wording written as a
// placeholder. Chapter 3 requires agricultural personnel to review and approve
// this content (and its sources) for local relevance before deployment.
// Keys must match the class names in models/models.json exactly.

export const RECOMMENDATIONS_STATUS = 'DRAFT - not yet reviewed by agricultural personnel';

export const RECOMMENDATIONS = {
  'Healthy': {
    pathogen: 'None detected among the five target diseases.',
    symptoms: 'No visible symptoms of Bacterial Leaf Blight, Sheath Blight, Leaf Blast, Leaf Scald or Brown Spot in the scanned area.',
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
};

export const UNCERTAIN_EXPLANATION = 'The model score was below the validated threshold, or the image did not meet the quality rules. The leaf may also show a condition outside the six supported categories. This app cannot identify unknown diseases.';
export const SCORE_NOTE = 'The percentage is the model\u2019s score for this class. It is not disease severity and not a confirmed diagnosis.';
