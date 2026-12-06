// Birth and early life of Jesus
export default [
  { id: 'annunciation', title: 'The Angel Visits Zechariah and Mary', ref: 'Luke 1', beats: [
    ['temple | Zechariah:priest:pray, Gabriel:angel:hover | | glow, smoke | mid', 'An old priest named Zechariah was burning incense in the temple when the angel Gabriel appeared: "Your wife Elizabeth will have a son, and you will name him John."'],
    ['temple | Zechariah:priest:shake, Gabriel:angel:talk | | glow | close', 'Zechariah doubted, because they were old. So he was unable to speak until the promise came true.'],
    ['village | Mary:mary:look, Gabriel:angel:hover | house@big | glow | mid', 'Six months later, Gabriel came to a young woman named Mary in Nazareth. "Greetings, you who are highly favoured! The Lord is with you."'],
    ['village | Mary:mary:kneel, Gabriel:angel:talk | house@big | glow, sparkle | close', '"You will have a son, and you are to call Him Jesus. He will be called the Son of the Most High." Mary said, "I am the Lord\'s servant. May it be as you have said."'],
  ] },
  { id: 'visitation', title: 'Mary Visits Elizabeth', ref: 'Luke 1', beats: [
    ['road | Mary:mary:walk | | | wide', 'Mary hurried to the hill country to visit her relative Elizabeth.'],
    ['village | Mary:mary:hug, Elizabeth:oldwoman:hug | house@big | sparkle | close', 'When Elizabeth heard Mary\'s greeting, the baby leapt inside her. Filled with the Holy Spirit, she said, "Blessed are you among women!"'],
    ['village | Mary:mary:sing, Elizabeth:oldwoman:listen | house@big | glow | mid', 'Mary sang, "My soul glorifies the Lord and my spirit rejoices in God my Saviour. He has lifted up the humble and filled the hungry with good things."'],
  ] },
  { id: 'john-born', title: 'The Birth of John the Baptist', ref: 'Luke 1', beats: [
    ['village | Elizabeth:oldwoman:stand, baby:baby:idle, neighbours:people:cheer | house@big | confetti | mid', 'Elizabeth had a son, and her neighbours rejoiced with her. They wanted to name him Zechariah, after his father.'],
    ['village | Zechariah:priest:write, Elizabeth:oldwoman:look | scroll | | close', 'But Elizabeth said, "No, he is to be called John." Zechariah asked for a writing tablet and wrote, "His name is John."'],
    ['village | Zechariah:priest:sing, neighbours:people:look | house@big | glow | mid', 'Immediately his mouth was opened and he began praising God: "You, my child, will be called a prophet of the Most High, to prepare the way for the Lord."'],
  ] },
  { id: 'nativity', title: 'The Nativity', ref: 'Luke 2', beats: [
    ['road | Joseph:man:lead, Mary:mary:ride, donkey:donkey:walk | | dusk | wide', 'Caesar Augustus ordered a census, so Joseph travelled to Bethlehem with Mary, who was expecting a baby.'],
    ['city | Joseph:man:plead, innkeeper:man:talk, Mary:mary:stand | | night | mid', 'When they arrived, the town was crowded and there was no room for them in the guest room.'],
    ['stable | Mary:mary:kneel, Joseph:man:kneel, baby:baby:idle, ox:ox:rest, donkey:donkey:idle | manger@center | night, glow | mid', 'There Mary gave birth to her firstborn son. She wrapped Him in cloths and laid Him in a manger.'],
    ['stable | Mary:mary:look, Joseph:man:stand, baby:baby:idle, flock:sheep:rest*2 | manger@center | night, sparkle | close', 'The Son of God had come into the world, not in a palace, but in a humble place, to be with us. They named Him Jesus.'],
  ] },
  { id: 'shepherds', title: 'The Shepherds and the Angels', ref: 'Luke 2', beats: [
    ['hills | shepherds:shepherds:sit, flock:sheep:rest*6 | fire@center | night | wide', 'That night shepherds were in the fields near Bethlehem, keeping watch over their sheep.'],
    ['hills | shepherds:shepherds:tremble, angel:angel:hover | | night, glow | low', 'An angel of the Lord appeared, and the glory of the Lord shone around them. "Do not be afraid. I bring you good news of great joy for all people. A Saviour has been born to you!"'],
    ['hills | shepherds:shepherds:look, angels:angels:fly | | night, glow, sparkle | sky', 'Suddenly a great company of angels appeared, praising God: "Glory to God in the highest, and on earth peace to those on whom His favour rests."'],
    ['stable | shepherds:shepherds:kneel, Mary:mary:sit, Joseph:man:stand, baby:baby:idle | manger@center | night, glow | mid', 'The shepherds hurried to Bethlehem and found the baby lying in the manger, just as they had been told. They spread the news, praising God.'],
  ] },
  { id: 'presentation', title: 'The Presentation in the Temple', ref: 'Luke 2', beats: [
    ['temple | Mary:mary:walk, Joseph:man:walk, baby:baby:idle | | | wide', 'When Jesus was forty days old, Mary and Joseph brought Him to the temple in Jerusalem to present Him to the Lord.'],
    ['temple | Simeon:oldman:raise, Mary:mary:stand, baby:baby:idle | | glow | close', 'An old man named Simeon took the baby in his arms and praised God: "Now let your servant depart in peace, for my eyes have seen your salvation, a light for all nations."'],
    ['temple | Anna:oldwoman:talk, Mary:mary:listen, people:people:listen | | sparkle | mid', 'An old prophetess named Anna came up and gave thanks to God, and spoke about the child to everyone looking forward to redemption.'],
  ] },
  { id: 'wise-men', title: 'The Wise Men and the Star', ref: 'Matthew 2', beats: [
    ['desert | magi1:wiseman:ride, magi2:wiseman:ride, magi3:wiseman:ride, camels:camel:walk*3 | star@sky | night | wide', 'Wise men from the East saw a new star rising and followed it, looking for the newborn King of the Jews.'],
    ['palace | Herod:king:talk, magi1:wiseman:listen, magi2:wiseman:listen | | night | mid', 'In Jerusalem King Herod was troubled. He secretly told them, "Find the child and tell me, so I can worship Him too." But Herod was lying.'],
    ['village | magi1:wiseman:kneel, magi2:wiseman:kneel, magi3:wiseman:kneel, Mary:mary:sit, child:baby:idle | star@sky~still, gold@center | night, glow | mid', 'The star stopped over the house where the child was. Overjoyed, they bowed down and worshipped Him, and gave Him gifts of gold, frankincense and myrrh.'],
    ['desert | magi1:wiseman:ride, camels:camel:walk*3 | | dawn | wide', 'Warned in a dream not to go back to Herod, they returned home by another road.'],
  ] },
  { id: 'flight-egypt', title: 'The Flight into Egypt', ref: 'Matthew 2', beats: [
    ['village | Joseph:man:sleep, angel:angel:hover | | night, glow | mid', 'An angel appeared to Joseph in a dream: "Get up! Take the child and His mother and escape to Egypt, for Herod is going to search for the child."'],
    ['egypt | Joseph:man:lead, Mary:mary:ride, child:baby:idle, donkey:donkey:walk | | night | wide', 'That same night they left for Egypt. They travelled along the Nile, and the Holy Family stayed in Egypt until Herod died.'],
    ['egypt | Joseph:man:look, Mary:mary:stand, child:baby:idle | | dawn, sparkle | mid', 'So the words of the prophet came true: "Out of Egypt I called my Son." Then the angel told Joseph it was safe, and they went home to Nazareth.'],
  ] },
  { id: 'boy-jesus', title: 'The Boy Jesus in the Temple', ref: 'Luke 2', beats: [
    ['road | Mary:mary:walk, Joseph:man:walk, family:family:walk | | dusk | wide', 'When Jesus was twelve, His family went to Jerusalem for the Passover. On the way home, Mary and Joseph realised He was not with them.'],
    ['temple | Jesus:boy:teach, teachers:priests:listen | scroll | | mid', 'After three days of searching, they found Him in the temple, sitting among the teachers, listening and asking questions. Everyone was amazed at His understanding.'],
    ['temple | Mary:mary:talk, Jesus:boy:talk, Joseph:man:look | | glow | close', 'Mary said, "Son, we have been searching for you." Jesus answered, "Didn\'t you know I had to be in my Father\'s house?" He went home with them and grew in wisdom and in favour with God and people.'],
  ] },
];
