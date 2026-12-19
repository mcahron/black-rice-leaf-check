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
    symptoms: 'Bright pink egg masses on stems, stakes or other objects above the water; cut stems, floating cut leaves and missing seedlings.',
    conditions: 'Continuously flooded fields, especially with young seedlings in the first weeks after transplanting.',
    management: 'Protect young rice in the first weeks after transplanting: keep the field well levelled, and from time to time lower the water to about 1-2 cm so snails cannot move and feed. Hand-pick snails and crush the egg masses. Put bamboo or wooden stakes in the field for snails to lay eggs on, then collect the eggs. Put screens with 5 mm mesh on water inlets. Ducks can be herded into the field once the rice is established.',
    source: 'TNAU Agritech Portal: Golden apple snails; Jackson (2020), Pacific Pests fact sheet No. 441.',
  },
  'Stem Borer Damage': {
    pathogen: 'Insect pest: yellow and white rice stem borers (Scirpophaga spp.).',
    symptoms: 'Dead, dried central shoot on young plants (deadheart), or white empty panicles at heading (whitehead).',
    conditions: 'Continuous planting with no fallow, and stubble left from the last crop.',
    management: 'Plant at the same time as neighbors after a fallow, and use resistant varieties. Do not spray insecticide in the first 40 days; plants make new tillers. No insecticide is needed once whiteheads appear. Rotavate the soil right after harvest to kill larvae.',
    source: 'PhilRice, Yellow and white rice stemborers fact sheet.',
  },
};

// Filipino version of the same advice (simple farmer words). Scientific names
// and source titles stay as written.
export const RECOMMENDATIONS_TL = {
  'Healthy': {
    pathogen: 'Wala sa 11 na sakit at peste na binabantayan ng app ang nakita sa bahaging ito.',
    symptoms: 'Berdeng dahon na walang batik, guhit, itlog ng kuhol o patay na usbong.',
    conditions: '-',
    management: 'Patuloy na bantayan ang palayan tuwing ilang araw. Isang bahagi lang ang sinuri, kaya tingnan din ang ibang dahon at tanim.',
  },
  'Bacterial Leaf Blight': {
    pathogen: 'Bacteria na Xanthomonas oryzae pv. oryzae.',
    symptoms: 'Mukhang basa hanggang dilaw na guhit mula sa dulo o gilid ng dahon. Pumuputi ito na parang dayami at kulot ang gilid.',
    conditions: 'Malakas na hangin at ulan, baha, maalinsangang panahon at sobrang abono (nitrogen).',
    management: 'Magtanim ng resistant na variety at gumamit ng binhi mula sa malusog na tanim. Panatilihing 2–3 cm ang tubig at iwasan ang baha. Tamang dami ng abono, huwag sugatan ang tanim, regular na magdamo, at patuyuin ang palayan pagkaani.',
  },
  'Sheath Blight': {
    pathogen: 'Fungus na Rhizoctonia solani.',
    symptoms: 'Habilog na abuhing-berdeng batik sa balat ng tangkay malapit sa tubig. Lumalaki ito at pumuputi na may kayumangging gilid.',
    conditions: 'Siksik na tanim, maalinsangang panahon at sobrang abono (nitrogen).',
    management: 'Tamang dami ng binhi at mas maluwag na pagitan ng tanim. Tamang abono (gamitin ang Leaf Color Chart). Patuyuin ang palayan nang ilang araw sa kasagsagan ng pagsuloy. Araruhin ang pinaggapasan at damo pagkaani. Gumamit lang ng rekomendadong fungicide kung kailangan.',
  },
  'Leaf Blast': {
    pathogen: 'Fungus na Pyricularia oryzae (Magnaporthe oryzae).',
    symptoms: 'Hugis-mata o hugis-diyamanteng batik na abuhin ang gitna at kayumanggi ang gilid.',
    conditions: 'Matagal na basa o hamog sa dahon, malamig na gabi, siksik na tanim at sobrang abono (nitrogen).',
    management: 'Magtanim ng resistant na variety at huwag magsiksik ng tanim. Tamang abono, maayos na patubig, at sirain ang natirang tanim na may sakit. Gumamit lang ng rekomendadong fungicide kung kailangan.',
  },
  'Leaf Scald': {
    pathogen: 'Fungus na Microdochium oryzae (Monographella albescens).',
    symptoms: 'Sugat mula sa dulo o gilid ng dahon na may salit-salit na mapusyaw at maitim na kayumangging guhit.',
    conditions: 'Maulang panahon, siksik na dahon at sobrang abono (nitrogen).',
    management: 'Maglagay lang ng urea ayon sa rekomendadong dami (Leaf Color Chart). Sa susunod na tanim: gumamit ng certified na binhi na walang sakit, linisin ang damo, at huwag ibalik sa palayan ang dayaming may sakit.',
  },
  'Brown Spot': {
    pathogen: 'Fungus na Bipolaris oryzae (Cochliobolus miyabeanus).',
    symptoms: 'Habilog na kayumangging batik na abuhin o mapusyaw ang gitna, madalas may dilaw na paligid.',
    conditions: 'Mahina o kulang sa sustansya na lupa, at kakulangan sa tubig.',
    management: 'Maglagay ng urea ayon sa rekomendadong dami at linisin ang damo. Sa susunod na tanim: dagdagan ng organikong pataba, gumamit ng certified na binhi (o binhing binabad sa mainit na tubig), magpalit ng pananim, at huwag ibalik ang dayaming may sakit.',
  },
  'Tungro': {
    pathogen: 'Virus ng tungro na dala ng green leafhopper (berdeng ngusong-kabayo).',
    symptoms: 'Naninilaw hanggang kulay-dalandan na dahon simula sa dulo, bansot na tanim at kaunting suloy.',
    conditions: 'Maraming green leafhopper, may sakit na tanim sa paligid, at hindi sabay-sabay na pagtatanim.',
    management: 'Magtanim ng resistant na variety at magpalit ng variety bawat panahon. Magtanim nang sabay-sabay sa kapitbahay at ipahinga ang apektadong lugar nang isang buwan. Bantayan ang maagang palatandaan, at araruhin ang palayang malubha ang tama.',
  },
  'Rice Hispa': {
    pathogen: 'Pesteng insekto: salagubang na rice hispa (Dicladispa armigera).',
    symptoms: 'Puting guhit kung saan kinakayod ng salagubang ang dahon, at puting mantsa dahil sa uod na kumakain sa loob ng dahon.',
    conditions: 'Sobrang abono (nitrogen) at siksik na batang tanim.',
    management: 'Huwag sobrahan ang abono, at huwag nang mag-abono ng nitrogen kung marami ang hispa. Hulihin ang salagubang gamit ang sweep net at patayin. Gumamit lang ng insecticide kung 2 o higit pa ang salagubang bawat puno.',
  },
  'Bacterial Leaf Streak': {
    pathogen: 'Bacteria na Xanthomonas oryzae pv. oryzicola.',
    symptoms: 'Makitid na maitim-berde hanggang naaaninag na guhit sa pagitan ng ugat ng dahon. Nagiging dilaw-dalandan hanggang kayumanggi ito.',
    conditions: 'Mainit at maalinsangang panahon na may hangin at ulan, at mga dahong may sugat.',
    management: 'Magtanim ng resistant na variety at gumamit ng binhing binabad sa mainit na tubig. Tamang abono at pagitan ng tanim, maayos na padaluyan ng tubig sa punlaan, at huwag putulan ang punla sa paglilipat-tanim. Pagkaani: sirain ang dayami, muling sumibol na tanim at ligaw na punla.',
  },
  'Narrow Brown Spot': {
    pathogen: 'Fungus na Cercospora janseana.',
    symptoms: 'Maikli at makitid na kayumangging guhit na sumusunod sa ugat ng dahon.',
    conditions: 'Huling yugto ng tanim at mainit, maalinsangang panahon; mas malala sa variety na madaling tamaan.',
    management: 'Magtanim ng resistant na variety at gumamit ng balanseng abono. Bihirang kailangan ang fungicide para sa batik sa dahon lang; magtanong muna sa agriculture office bago mag-spray.',
  },
  'Golden Apple Snail': {
    pathogen: 'Peste: golden kuhol (Pomacea canaliculata). Ang nakita ng app ay ang pink na itlog nito.',
    symptoms: 'Matingkad na pink na kumpol ng itlog sa tangkay, tulos o ibang bagay na nasa ibabaw ng tubig; putol na tangkay, lumulutang na putol na dahon at nawawalang punla.',
    conditions: 'Palayang laging may baha, lalo na kung bata pa ang punla sa mga unang linggo pagkatapos maglipat-tanim.',
    management: 'Protektahan ang batang palay sa mga unang linggo pagkatapos maglipat-tanim: panatilihing pantay ang palayan, at paminsan-minsan ibaba ang tubig sa mga 1-2 cm para hindi makagalaw at makakain ang kuhol. Pulutin ang kuhol at durugin ang mga itlog. Maglagay ng tulos na kawayan o kahoy para doon mangitlog ang kuhol, at kolektahin ang mga itlog. Maglagay ng screen na may 5 mm na butas sa daanan ng tubig. Puwedeng pakawalan ang mga pato sa palayan kapag matibay na ang palay.',
  },
  'Stem Borer Damage': {
    pathogen: 'Pesteng insekto: dilaw at puting stem borer o uod sa tangkay (Scirpophaga spp.).',
    symptoms: 'Patay at tuyong gitnang usbong sa batang tanim (deadheart), o puti at walang lamang uhay sa pag-uuhay (whitehead).',
    conditions: 'Tuloy-tuloy na pagtatanim na walang pahinga, at natirang pinaggapasan mula sa nakaraang tanim.',
    management: 'Magtanim nang sabay-sabay sa kapitbahay pagkatapos ipahinga ang lupa, at gumamit ng resistant na variety. Huwag mag-spray ng insecticide sa unang 40 araw; gumagawa pa ng bagong suloy ang tanim. Hindi na kailangan ng insecticide kapag may whitehead na. Araruhin agad ang lupa pagkaani para mamatay ang mga uod.',
  },
};

export const UNCERTAIN_EXPLANATION = 'The model score was below the validated threshold, or the image did not meet the quality rules. The plant may also show a condition outside the twelve supported categories. This app cannot identify unknown diseases or pests.';
export const SCORE_NOTE = 'The percentage is the model\u2019s score for this class. It is not disease severity and not a confirmed diagnosis.';
