// Each turn has a prompt, the successful reply and two alternatives with feedback.
function turn(prompt, right, reply, wrong, hint, other, clue) {
  return { prompt, options: [[right, reply], [wrong, hint], [other, clue]] };
}

export const missions = {
  forest: {
    script: "Welcome to Eco Island Radio. The forest team usually meets at the school. Today, meet at the bridge instead. Bring a small shovel. Leo has enough gloves for everyone.",
    turns: [
      turn("Where should the team meet today?", "At the bridge.", "Right! Today’s meeting place is different.", "At school.", "That’s the usual place. Listen for “instead”.", "At Leo’s house.", "Leo has supplies. Listen for a place to meet."),
      turn("What do you need to bring?", "A tool for digging.", "A shovel helps you dig holes for trees.", "A pair of gloves.", "Listen for what Leo already has.", "A bag of seeds.", "Listen for a tool, not something to plant."),
      turn("I have gloves in two sizes. Which pair would you like?", "Can I try the small ones?", "Of course. Here you are!", "I have two shovels.", "I’m asking about the size of your gloves.", "Let’s meet at two.", "Two is the number of sizes. Which one fits you?"),
      turn("These gloves are too small for me. Can we swap?", "Sure. You can have my large ones.", "Thanks! Now we can work together.", "Here’s another small pair.", "My fingers need more room.", "Yes, the bridge is near.", "Swap means exchange. Can we exchange gloves?")
    ],
    bags: ['Newspaper', 'Bottle', 'Apple core'],
    order: [2, 0, 1],
    clues: ['Find the part of a fruit that you leave after eating it.', 'Pick up the paper people read to get the news.', 'Collect the container you can fill with water.']
  },
  ocean: {
    script: "Here is the beach report. The morning clean-up is over. The next group starts at three this afternoon. Meet Marina near the boats. The path to the lighthouse is closed.",
    turns: [
      turn("Which group can you still join?", "The afternoon group.", "Yes, it starts at three.", "The morning group.", "Listen to what is already over.", "The evening group.", "Listen for the time of day after lunch."),
      turn("Where will Marina be waiting?", "By the boats.", "Right. Near and by both work here.", "By the lighthouse.", "The path to one place is closed.", "By the beach café.", "Listen for something that travels on water."),
      turn("I can see a net and some cans. Which one could trap a turtle?", "The net could catch it.", "Exactly. Let’s ask the rescue team for help.", "A turtle could drink from a can.", "I’m asking what could trap it.", "The boat leaves at three.", "The question is about an animal in danger."),
      turn("The rescue team is on the phone. How can I explain where we are?", "Say we’re next to the boats.", "Good. They know where to find us.", "Say we arrived at three.", "They need a place, not a time.", "Tell them to take the lighthouse path.", "Remember the path is closed. Where did we meet?")
    ],
    bags: ['Fishing net', 'Drink can', 'Plastic bag'],
    order: [0, 2, 1],
    clues: ['Find the object fishers use to catch many fish at once.', 'Now look for a light plastic object with handles for carrying shopping.', 'Finish with the metal container for a cold drink.']
  },
  city: {
    script: "News from the Green Team. The paper bin is full. Please take your old newspapers to the library today. The library closes at five, so come before then.",
    turns: [
      turn("Why can’t the team use the paper bin?", "There’s no space left.", "Exactly. The bin is full.", "It’s broken.", "Listen to the word after “bin is”.", "It’s at the library.", "The library is another place to take paper. Why?"),
      turn("Which plan follows the announcement?", "Go to the library at four.", "Four is before closing time.", "Go to the library at six.", "Listen again for the closing time.", "Use the school bin at four.", "The time works, but the bin has no space."),
      turn("These newspapers are heavy. Could you give me a hand?", "Sure, I’ll carry half.", "Thanks! Half each is much easier.", "Yes, it’s four o’clock.", "Give me a hand means help me.", "I’ll bring more newspapers.", "More paper makes the load heavier."),
      turn("I didn’t hear the closing time. Could you repeat it?", "It closes at five.", "Great! We still have time.", "There are five newspapers.", "I need to know when the library closes.", "It’s near the school.", "I know where it is. What time does it close?")
    ],
    bags: ['Glass jar', 'Cardboard', 'Banana peel'],
    order: [1, 0, 2],
    clues: ['Start with the thick paper used to make boxes.', 'Next, find a glass container that can hold jam.', 'Finish with the yellow skin of a fruit.']
  },
  farm: {
    script: "A message from Sunny Farm. The tomato plants are still wet, but the lettuce needs water. Please water it after sunset. Use the rainwater in the blue barrel, not the tap.",
    turns: [
      turn("Which crop needs attention today?", "The lettuce.", "Right. The other plants are still wet.", "The tomatoes.", "Listen for the change after “but”.", "The potatoes.", "Listen for a green vegetable with leaves."),
      turn("When and how should you water it?", "In the evening, with rainwater.", "After sunset, use water from the barrel.", "In the morning, with rainwater.", "Listen for when the sun goes down.", "In the evening, with tap water.", "The time is right. Listen for where the water comes from."),
      turn("I’ve got a red barrel and a blue one. Which one did the radio mention?", "The blue one, please.", "Yes, that’s where we keep the rainwater.", "The red one, please.", "Think of the colour of a clear sky.", "The tomatoes are red.", "I mean the colour of the water container."),
      turn("The watering can is too heavy when it’s full. Any ideas?", "We could fill it halfway.", "Good idea. Less water makes it lighter.", "We could use a bigger full can.", "A bigger full can weighs more.", "We should water at noon.", "Changing the time won’t make the can lighter.")
    ],
    bags: ['Broken hose', 'Eggshells', 'Juice carton'],
    order: [1, 2, 0],
    clues: ['Find what is left when you break eggs to make breakfast.', 'Next, collect the box that held a fruit drink.', 'Find the long tube that used to carry water to plants.']
  },
  energy: {
    script: "Windy Hills power report. There is very little wind today, but the sky is clear. The solar panels are working well. Please charge the school tablets at midday and leave the lights off until it gets dark.",
    turns: [
      turn("Which source can give the school plenty of power today?", "The sun.", "A clear sky helps the solar panels.", "The wind.", "Listen for how much wind there is.", "Burning coal.", "Listen for the equipment that is working well."),
      turn("What should the class do at noon?", "Charge the tablets.", "Noon means midday.", "Turn on the lights.", "Listen for what should stay off until dark.", "Wait until dark to charge the tablets.", "There are two instructions. Which one mentions midday?"),
      turn("It’s bright in here. Do we need the lights yet?", "No, we have enough daylight.", "Right. We can use the sunlight.", "Yes, it’s already dark.", "Bright means there is a lot of light.", "The tablets are on the desk.", "I’m asking whether we need electric light."),
      turn("My tablet is almost out of power. May I borrow your charger?", "Sure. Please give it back after class.", "Thanks! I’ll return it then.", "You can keep my textbook.", "A book won’t charge my tablet.", "I’ll borrow your charger.", "I’m the one who needs to borrow something.")
    ],
    bags: ['Battery', 'Light bulb', 'Cable'],
    order: [2, 1, 0],
    clues: ['Find the long wire that connects a charger to a tablet.', 'Next, find the part of a lamp that gives off light.', 'Finally, find the small object that stores power for a torch.']
  }
};

export function nextBag(mission, collected) {
  return mission.order.find(index => !collected[index]);
}
