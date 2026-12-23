// The poems this app can write with no internet and no key.
// Every couplet and haiku is original. In each list the first two couplets can open a poem
// and the last can close one. tests/verse.test.js checks the metre and rhyme of every line.

export const COUPLETS = {
  en: {
    joy: `The morning kicked the curtains wide / and let the whole street come inside.
My shoes are untied, let them be, / the pavement wants to dance with me.
A kettle sings, a window hums, / I count my luck on both my thumbs.
I laughed until I lost my place / and found it written on your face.
So leave the music on till late, / the washing and the world can wait.`,
    love: `You left your cup beside the bed, / I drank the cold last inch instead.
I know your footsteps on the stair / the way that lungs know there is air.
You hum off-key while washing rice, / I've never heard the same tune twice.
Your name is such a little sound / to turn a whole long day around.
If I am asked what home is for, / I'll say your shoes beside my door.`,
    gratitude: `You never made a speech of it, / you saw the dark, you came to sit.
You split your bread when bread was small / and swore you had no need at all.
I kept the little things you said / like folded notes beneath my bed.
I have no gold, I have this line, / and half of all the luck that's mine.
So here is thanks, too plain, too late, / still warm, and carried on a plate.`,
    hope: `The seed has never seen the light, / it climbs towards it through the night.
One window burning, four floors high, / can hold up half a heavy sky.
The branch they cut back in the fall / is green above the garden wall.
I set the table, lay the spoon, / for something good is coming soon.
Tomorrow has its boots on now, / it does not need to tell me how.`,
    sadness: `The chair you liked still holds its place, / I dust around the empty space.
It rained all week. I wore your coat / and kept the weather in my throat.
I cooked for two again tonight / and left the second plate in sight.
Some grief is loud, but mine is small, / it hums behind the kitchen wall.
So let me sit here, let it rain, / no need to name or mend the pain.`,
    anger: `I swallowed it for seven years, / it grew its teeth, it grew its ears.
Don't tell me hush, don't bring me tea, / there is a thunder due to me.
My mouth is full of broken plates, / I'm done with knocking at your gates.
You called it nothing. Watch it burn, / the bridge you need for your return.
I'll set it down when it is heard, / and not before, not by one word.`,
    fear: `The clock is louder after three, / the coat rack wears a face at me.
I check the lock, I check the lock, / the silence has begun to knock.
My hands are birds inside a net, / they fight a thing not happened yet.
What if, what if, the small mind sings, / and what-ifs fly on borrowed wings.
I breathe in four, I breathe out slow, / the dark is just a room I know.`,
    wonder: `A snail has crossed the whole wide wall / and no one clapped for it at all.
The starlight on my window sill / set out long since, and travels still.
Who taught the salt to find the sea? / Who put the question into me?
I turned a common stone around / and there were oceans in the ground.
Don't tell me how, not yet, not now, / just let me stand here saying wow.`,
    turn: `Then something moved, as thin as thread, / and pulled me up, and on ahead.
I cannot tell you when it turned, / or what it was the long night learned.`,
  },
  es: {
    joy: `La mañana abre la puerta / y la calle está despierta.
Bailan solos mis zapatos / y hacen música los platos.
Me reí con tantas ganas / que se abrieron las ventanas.
Canta el agua, canta el vino, / canta el polvo del camino.
Que se quede así la vida, / con la música encendida.`,
    love: `Tu taza junto a la mía / es mi forma de alegría.
Reconozco tu pisada / aunque no me digas nada.
Cantas mal, y qué me importa / si la noche se hace corta.
Con tu nombre en la garganta / hasta el lunes se levanta.
Si preguntan por mi casa, / es tu risa cuando pasa.`,
    gratitude: `Te sentaste aquí a mi lado / sin haberte yo llamado.
Me partiste el pan pequeño / y velaste por mi sueño.
Guardo todo lo que diste / para el día en que esté triste.
No tengo oro, tengo el canto, / y te debo tanto, tanto.
Estas gracias llegan tarde, / pero traen la luz que arde.`,
    hope: `La semilla, bajo el suelo, / ya conoce todo el cielo.
Hay un foco en la ventana / que ya huele a la mañana.
Al rosal que fue cortado / otro verde le ha llegado.
Pongo un plato más en mesa, / que va a entrar una sorpresa.
El mañana está en camino, / trae polvo, pan y vino.`,
    sadness: `Sigue quieta aquí tu silla / y una luz muy amarilla.
Llueve dentro de mi abrigo / y la lluvia habla conmigo.
Cociné para los dos / y la mesa dijo adiós.
Esta pena no hace ruido, / es un pájaro dormido.
Que se quede y que me duela, / yo le prendo alguna vela.`,
    anger: `Lo callé por muchos años / y el callar hace sus daños.
Tengo vidrios en la boca / y esta vez a mí me toca.
No me pidas que sonría / con la casa tan vacía.
Soy tormenta con motivo / y este trueno sigue vivo.
Lo que quemo aquí lo digo, / y mañana ya no sigo.`,
    fear: `Son las tres y todo cruje, / una sombra tose y ruge.
Cierro puertas, cuento llaves, / y mis manos son dos aves.
Tengo miedo de un mañana / que me mira en la ventana.
¿Y si pasa lo que pienso? / El pasillo es más inmenso.
Cuento cuatro, respiro hondo, / y hay un suelo allá en el fondo.`,
    wonder: `Cruza el muro un caracol / y se lleva todo el sol.
Esta luz de las estrellas / viene de antes: son sus huellas.
¿Quién le dijo al mar su nombre? / ¿Quién le puso sed al hombre?
Levanté una piedra fría / y debajo el mar latía.
No me expliques, no hace falta, / que la luna está muy alta.`,
    turn: `Y de pronto, no sé cuándo, / algo en mí se fue soltando.
Pero gira la marea / y la casa se clarea.`,
  },
  hi: {
    joy: `सुबह ने खिड़की खोली है, / धूप आँगन में बोली है।
पाँव ज़मीं पर टिकते कब हैं, / आज मिले जो अपने सब हैं।
हँसते हँसते साँस भी भूले, / मन ने डाले नभ में झूले।
चाय की भाप भी गाती है, / गली भी मेरे घर आती है।
आज न पूछो कल की बातें, / रख लो ये चमकीली रातें।`,
    love: `तेरे कप से चाय जो पी है, / अब हर सुबह ज़रा मीठी है।
सीढ़ी पर जो आहट आई, / दिल ने पहले ही पढ़ पाई।
बेसुर गाना तेरा प्यारा, / उसमें मेरा जीवन सारा।
नाम तेरा है छोटा सा ही, / दिन भर संग चले है राही।
पूछे कोई घर का मतलब, / तेरी चप्पल दर पर है जब।`,
    gratitude: `तुम चुपचाप चले आए थे, / एक दिया भी ले आए थे।
आधी रोटी तुमने बाँटी, / तब जाकर वो रात थी काटी।
बातें जो तुमने बोली थीं, / मन की गुल्लक में रख ली थीं।
सोना चाँदी पास कहाँ है, / गीत मगर ये एक यहाँ है।
देर से ही पर लो ये वंदन, / तुम से महका मेरा आँगन।`,
    hope: `बीज अँधेरे में सोता है, / फिर भी भीतर कुछ होता है।
एक दिया है दूर गली में, / जैसे ख़ुशबू बंद कली में।
कल तक सूखी जो डाली थी, / आज उसी पर हरियाली थी।
थाली एक बढ़ा कर रखना, / आने को है अच्छा सपना।
कल ने जूते बाँध लिए हैं, / रस्ते ने भी दीप दिए हैं।`,
    sadness: `कुर्सी अब भी वहीं पड़ी है, / चुप्पी उसके पास खड़ी है।
बारिश मेरे कोट में ठहरी, / और गले में रात है गहरी।
खाना फिर से दो का डाला, / बैठा रहा इक ख़ाली प्याला।
दुख मेरा कुछ शोर न करता, / बस दीवारों में है झरता।
बैठो दुख, थोड़ा सुस्ता लो, / मैं भी रो लूँ, तुम भी गा लो।`,
    anger: `बरसों तक ये बात दबाई, / अब इसने आवाज़ उठाई।
मुँह में मेरे काँच भरा है, / घाव अभी तक यहाँ हरा है।
मत बोलो अब चुप रहने को, / और नहीं कुछ है सहने को।
ये बादल बेवजह नहीं है, / बिजली का भी पता यहीं है।
सुन लो तो ठंडा हो जाऊँ, / वरना कैसे चुप सो जाऊँ।`,
    fear: `तीन बजे हैं, घड़ी है भारी, / परछाईं की पहरेदारी।
ताला देखा, फिर से देखा, / चौखट पर है डर की रेखा।
हाथ मेरे दो पंछी जैसे, / पिंजरे में बैठे हों कैसे।
जो न हुआ उससे डरता मन, / गिनता रहता अपनी धड़कन।
गिन कर धीरे साँस मैं छोड़ूँ, / डर से अपना नाता तोड़ूँ।`,
    wonder: `एक सितारा छत पर चमका, / बरसों पुराना क़िस्सा दमका।
घोंघा चढ़ कर छत तक पहुँचा, / आज वही है सबसे ऊँचा।
किसने नदी को राह बताई, / किसने मुझ में प्यास जगाई।
एक ज़रा सा पत्थर पलटा, / सागर निकला उसमें उलटा।
अभी न खोलो ये सब परतें, / रहने दो कुछ मीठी शर्तें।`,
    turn: `जाने कब ये मौसम बदला, / भीतर कोई झरना मचला।
फिर इक धागा हाथ में आया, / उसने मुझको पार लगाया।`,
  },
}

export const HAIKU = {
  en: {
    joy: `bare feet on wet grass / the whole garden laughing back / nobody is late
mango on my chin / summer running down my wrist / no one says sorry`,
    love: `two cups on the sink / yours still warm along the rim / I drink from that side
you sleep, the fan turns / I learn the shape of quiet / breath by breath by breath`,
    gratitude: `you walked me back home / the long road forgot to be / as long as it was
the tea you left me / still had its small cloud of steam / I held it and stayed`,
    hope: `under last year's leaves / a green thumbprint of something / pushing at the lid
the night bus is late / still, far off, two yellow lights / keep getting bigger`,
    sadness: `your number still saved / I type hello, then I let / the screen go to sleep
rain on the window / even the glass has given / up holding it in`,
    anger: `door slammed, cups shaking / what I said is small beside / what I did not say
a match in the rain / struck and struck and struck again / one day it will catch`,
    fear: `three in the morning / all the coats turn into men / I count my own breath
the lift stops, lights blink / my heart climbs the stairs instead / two floors at a time`,
    wonder: `one drop on a leaf / holding the whole upside down / sky without spilling
moth at the window / what does it call the thing we / have only called light`,
  },
  es: {
    joy: `Pies en la hierba, / todo el jardín se ríe, / nadie se apura.
Mango en la boca, / el verano me corre / por las muñecas.`,
    love: `Tazas gemelas, / la tuya sigue tibia, / bebo en tu orilla.
Duermes y aprendo / la forma del silencio / por cómo alientas.`,
    gratitude: `Fuiste conmigo / y el camino tan largo / se hizo pequeño.
Té que dejaste / con su nube pequeña, / lo abracé un rato.`,
    hope: `Bajo las hojas / una huella muy verde / empuja el techo.
Bus de la noche, / dos luces a lo lejos / se hacen más grandes.`,
    sadness: `Guardo tu número, / escribo un hola y dejo / que duerma el brillo.
Llueve en el vidrio, / hasta el cristal se cansa / de contenerlo.`,
    anger: `Tiembla la mesa, / lo que dije es pequeño, / lo que callé arde.
Fósforo y lluvia, / lo froto y lo refroto, / un día prende.`,
    fear: `Son ya las cuatro, / cada abrigo es un hombre, / cuento mi aliento.
Se va la luz, / mi corazón se sube / por la escalera.`,
    wonder: `Gota en la hoja, / sostiene todo el cielo / y no derrama.
Polilla y lumbre, / ¿qué nombre le habrá puesto / a lo encendido?`,
  },
  hi: {
    joy: `नंगे पाँव हैं / घास पूरी हँसती / देर किसे है
आम का रस / कलाई तक बहा / कौन पोंछे ये`,
    love: `दो कप रखे / तेरा ज़रा सा गर्म / वहीं से पिया
नींद में है तू / साँस साँस सीखूँ मैं / चुप का रूप`,
    gratitude: `साथ थे तुम / लंबी सड़क भूली / अपनी दूरी
रखी थी चाय / भाप की छोटी घटा / हाथों में रखी`,
    hope: `सूखे पत्तों में / हरी उँगली कोई / द्वार छूती है
बस है देर / दूर दो पीली बत्ती / बड़ी हो रहीं`,
    sadness: `नंबर वही / लिख कर मिटाया / फिर से हैलो
काँच पे बूँदें / थक गया काँच भी / रोकते हुए`,
    anger: `काँपे बर्तन / जो कहा वो कम था / बाक़ी है आग
भीगी तीली है / घिसती बार बार / जलेगी कभी`,
    fear: `रात के तीन / हर कोट आदमी / गिनूँ मैं साँस
बत्ती गई है / दिल सीढ़ियाँ चढ़ा / एक साथ दो`,
    wonder: `पत्ते पे बूँद / उलटा पूरा नभ / गिरता नहीं
पतंगा पूछे / जिसे कहें लौ हम / क्या है वो चीज़`,
  },
}

export const parse = block => block.split('\n').map(row => row.split(' / '))
