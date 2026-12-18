export const missions = [
{
 words:["loaves","panes","chatted","conversaron"],
 read:["What is the diary mostly about?","Bella’s busy day before she forgot","A school trip to the forest","Tom’s first day at school","Bella describes her morning, afternoon and evening."],
 clip:"Grandma Rose here. Bella packed two bags. The white bag had bread. The blue bag had cookies for the children. Please bring their snack.",
 listen:["Which bag will you take to the students?","The blue bag","The white bag","Both bags","The children’s snack was in the blue bag. White was for bread."],
 who:"Bella", talk:["My hands are full. Ask Tom for help with the bag.","Tom, can you carry this for me?","Tom, what did you bake?","Tom, is this your bag?","Thanks! Tom can carry it to school.","I need someone to carry it. Ask for an action, not information."],
 write:["Finish Bella’s note. I ___ the cookies. (pack)","Add -ed to pack.","packed","I packed the cookies"]
},
{
 words:["tent","carpa","owl","búho"],
 read:["Why could the campers sleep after the noise?","They knew it was just a bird.","They found the key that evening.","The bear took their tent.","The owl explains the sound. They found the key the next morning."],
 clip:"Mia, did you put the key in the tent? No, Nico. I put it in my backpack, next to the map. The tent is empty.",
 listen:["Where should Leo look for the key?","In Mia’s backpack","Inside the tent","Under the tent","Mia says the tent is empty. The map and key are together."],
 who:"Ranger Leo",talk:["We found the key. Ask Nico about the place where he found it.","Where did you find it?","When did you find it?","Who found it?","Nico says he found it under a rock!","When asks about time. Who asks about a person. I need a place."],
 write:["Record the discovery. Nico ___ a silver key. (find)","Use the irregular past of find.","found","Nico found a silver key","Nico found an old silver key"]
},
{
 words:["hurt","herido","repair","reparar"],
 read:["What does ‘repair’ mean here?","Fix something broken","Paint something blue","Look for something lost","The bridge broke. New wood will make it safe again."],
 clip:"Attention, travellers! The bridge is closed. The bus did not leave. A boat is waiting by the big rock. Take the boat to the castle.",
 listen:["How can the children reach the castle now?","By boat","By bus","On foot across the bridge","The bus stayed here and the bridge is closed. Only the boat can cross."],
 who:"Captain Ana",talk:["A traveller wants to walk across. Give advice.","You should take the boat.","You should use the bridge.","Did you see the boat?","Good advice! I’ll show them the way to the rock.","The bridge is unsafe. Recommend safe transport with ‘should’."],
 write:["Correct the report. Write the opposite of “The bus left.” Use leave.","After did not, use the base verb leave.","The bus didn’t leave","The bus never left","It didn’t leave"]
},
{
 words:["coat","abrigo","behind","detrás de"],
 read:["Why did Maya write to you?","To warn you about a visitor","To invite you to a party","To sell you a book","‘Please be careful’ tells us she thinks there is danger."],
 clip:"Explorer, this is Queen Maya. First, take the letter to the guard. Then, show him the silver key. Keep the black book closed.",
 listen:["What should you do just before showing the key?","Give the guard the letter","Open the book","Leave the castle","First comes the letter. The key comes next. The book stays closed."],
 who:"Queen Maya",talk:["The guard needs proof. Ask if he saw the visitor yesterday.","Did you see the visitor yesterday?","Do you see the visitor now?","Did you visit the guard?","He did! He remembers the purple coat.","Ask the guard about seeing someone in the past. Use Did you + base verb."],
 write:["Ask the guard a yes/no question about yesterday. Use you / see / the black book.","Start with Did you. Use see, not saw.","Did you see the black book yesterday?","Yesterday, did you see the black book?","Did you see the black book?"]
},
{
 words:["stalls","puestos","crowded","lleno de gente"],
 read:["Where could you rest away from the noise?","At the hotel","In the market","On the busy streets","The writer slept well at the quiet hotel."],
 clip:"Welcome to Brightwater! The hotel was full yesterday. Today we have rooms. For a quiet room, ask for the garden side. The street side is noisy.",
 listen:["Book a room for Grandma Rose. She needs sleep.","Garden side","Street side","No rooms today","Yesterday it was full. Today the garden side is quiet."],
 who:"Zara",talk:["What do you think of the market? Give an opinion and a reason.","I like it because it’s colourful.","It opens at nine.","Where is the market?","I love the colours too! I’ll save a postcard for Rose.","I asked how you feel and why. Try ‘I like … because …’."],
 write:["Add a warning to the postcard. Describe the stairs in the past. Use dark and dangerous.","Stairs is plural. Use were and join both adjectives.","The stairs were dark and dangerous","The stairs were dangerous and dark","They were dark and dangerous","They were dangerous and dark","The stairs were both dark and dangerous"]
},
{
 words:["lonely","solo, sin compañía","forgot","olvidé"],
 read:["What does Mortimer hope you will do?","Welcome him home","Give him more magic","Leave him alone forever","His final question asks for a place in the village again."],
 clip:"I went to the tower alone. I thought magic was enough. Now I want to give the memories back. Meet me at the fountain after sunset, not before.",
 listen:["Choose the meeting that will restore the memories.","At the fountain in the evening","At the fountain at noon","At the tower at night","After sunset means evening. The tower was his old home."],
 who:"Mortimer",talk:["I hurt my friends. How can I make things right?","Say sorry and return their memories.","Keep the book and hide.","Take more memories.","I’m sorry. I’ll give them back. Let’s go home!","Hiding or taking more memories will hurt them again. Help me repair the harm."],
 write:["Write the last diary entry as Mortimer. Use I / feel / lonely / because / nobody / visit / me. Use the past.","Feel changes to felt. Visit is regular. Join the ideas with because.","I felt lonely because nobody visited me","I felt lonely because no one visited me","Because nobody visited me, I felt lonely","Because no one visited me I felt lonely","I felt lonely because nobody came to visit me","I felt lonely because nobody visited me on my birthday"]
}
];

export function normalize(s) {
 return s.toLowerCase().replace(/[’‘`]/g,"'").replace(/\b(did|was|were)n't\b/g,"$1 not")
   .replace(/[.,!?"“”]/g," ").replace(/\s+/g," ").trim();
}
