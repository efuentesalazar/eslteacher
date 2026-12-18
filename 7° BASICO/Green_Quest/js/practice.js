// Each task gives a situation, ordered cues, a model and a targeted hint.
export const practice = {
  forest: {
    words: {wind:'viento', burned:'quemó', silent:'silencioso', threw:'lanzó'},
    A: ['Give advice to a camper.', 'you / should / take / your rubbish / home', 'You should take your rubbish home.', 'Después de should usa take, sin to.'],
    R: ['The sign says NO FIRES. Tell a visitor the rule.', 'you / must (negative) / light / fires', "You mustn’t light fires.", 'Para prohibir usa must not o mustn’t.'],
    Z: ['Explain why trees need water.', 'if / trees / do not get / water / they / die', 'If trees don’t get water, they die.', 'Trees es plural. Usa do not o don’t y el verbo base.']
  },
  ocean: {
    words: {shells:'conchas', neck:'cuello', scissors:'tijeras', healthy:'sana'},
    A: ['Suggest a way to use less plastic.', 'we / could / reuse / our bags', 'We could reuse our bags.', 'Could expresa una posibilidad. Le sigue el verbo sin to.'],
    R: ['Bags are free here. Explain the offer.', 'you / do not / have to / pay / for a bag', 'You don’t have to pay for a bag.', 'No es necesario pagar. Usa don’t have to, no mustn’t.'],
    Z: ['What happens to plastic in the wind?', 'if / the wind / blow / plastic bags / move', 'If the wind blows, plastic bags move.', 'The wind es singular y lleva -s en el verbo. Bags es plural.']
  },
  city: {
    words: {weighed:'pesamos', rubbish:'basura', landfill:'vertedero', bins:'basureros'},
    A: ['Tell Sam how to save paper.', 'you / should / use / both sides / of the paper', 'You should use both sides of the paper.', 'Usa should + use. Both sides significa ambos lados.'],
    R: ['It is Sam’s job today.', 'Sam / have to / empty / the bins', 'Sam has to empty the bins.', 'Con una sola persona, have to cambia a has to.'],
    Z: ['Explain the benefit of reusing paper.', 'if / we / reuse / paper / we / produce / less rubbish', 'If we reuse paper, we produce less rubbish.', 'Con we, ambos verbos van en presente sin -s.']
  },
  farm: {
    words: {dry:'seco', drought:'sequía', 'drip irrigation':'riego por goteo', roots:'raíces'},
    A: ['Give advice during a drought.', 'we / should (negative) / waste / water', 'We shouldn’t waste water.', 'Para desaconsejar algo usa should not o shouldn’t.'],
    R: ['Pedro is responsible for the chickens.', 'Pedro / have to / feed / the chickens', 'Pedro has to feed the chickens.', 'Pedro equivale a he. Usa has to + verbo base.'],
    Z: ['Explain a problem on the farm.', 'if / a tap / leak / it / waste / water', 'If a tap leaks, it wastes water.', 'A tap e it son singulares. Agrega -s a los dos verbos.']
  },
  energy: {
    words: {sunlight:'luz solar', renewable:'renovable', 'run out':'se agotan', coal:'carbón'},
    A: ['Suggest a way to save electricity.', 'we / could / turn off / the lights', 'We could turn off the lights.', 'Después de could usa turn off para decir apagar.'],
    R: ['The solar park requires a helmet.', 'visitors / must / wear / a helmet', 'Visitors must wear a helmet.', 'Must expresa obligación. Usa wear sin to.'],
    Z: ['Explain how solar panels work.', 'if / sunlight / hit / solar panels / they / produce / electricity', 'If sunlight hits solar panels, they produce electricity.', 'Sunlight lleva hits. Con they usa produce, sin -s.']
  }
};

function normalise(text) {
  return text.toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\b(should|must|do)n't\b/g, '$1 not')
    .replace(/[,.!?]/g, ' ').trim().replace(/\s+/g, ' ');
}

export function matchesModel(text, model) {
  return normalise(text) === normalise(model);
}
