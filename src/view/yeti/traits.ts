// Keep collection spellings on the lookup side. Unlisted equipment gets the
// nearest silhouette in the bathhouse wardrobe, never a logo or a sacred mark.
export const hats: Record<string,string> = {
  'Blue Headband (SUI OG)':'blueBand','Gray Yin And Yang Bandana':'grayBand',
  'Red Yin And Yang Bandana':'redBand','Lofi Plushie Hat':'plush',Halo:'halo',
  'Viking Helmet':'viking','Tie Dye Bandana':'tieBand',Crown:'crown',Fishbowl:'fish','Storm Cloud':'cloud',
  'Lofi Bucket Hat':'blueBand','Snakeskin Bucket Hat':'grayBand','Russian Toboggan':'plush',
  'Cheetah Bucket Hat':'tieBand','Cowboy Hat':'viking','Make Crypto Great Again Hat':'redBand',
  'Spinner Hat':'tieBand','Satallite Dish':'halo','Arrow Head':'viking',Mushrooms:'redBand',
  Headphones:'plush','Hanya Mask':'viking','MF Doom Mask':'viking','Obito Mask':'grayBand'
}
// Width, height and offset from the head in world pixels.
export const crownSocket: Record<string,[number,number,number,number]> = {
  blueBand:[116,56,-12,-37],grayBand:[116,68,-10,-40],redBand:[116,68,-10,-40],
  tieBand:[116,68,-10,-40],plush:[136,97,0,-37],halo:[82,24,2,-68],
  viking:[124,66,1,-57],crown:[79,49,3,-59],fish:[81,61,0,-72],cloud:[80,51,-3,-70]
}
export const shirts: Record<string,string> = {
  'Fanny PacK':'pouch','I Love Greenland Shirt':'glacier','Lofi Hoodie':'hoodie',
  'Hawaiian Shirt':'flowers','Sui Basketball Jersey':'jersey','Binance Shirt':'sun',
  'Lab Coat':'coat','Army Uniform':'camo','Vintage 80s Snow Suit':'ski',
  'Penrose Triangle Gold Chain':'sun','DMC Chain':'sun','Prison Jumpsuit':'jersey',
  'Tribal Bone Necklace':'pouch','Trump Iconic Suit':'coat','Lofi Snowboard':'ski',
  'Caveman Overall':'pouch','Walrus Protocol Shirt':'glacier','Monkey Suit':'hoodie',
  'Astronaut Suit':'ski','Demon Slayer Robe':'coat','Akatsuki Cloak':'hoodie'
}
export const auras: Record<string,string> = {
  'Power Portal':'portal','Blue Flames':'flame','Aurora Borealis':'aurora','Om Symbols':'drop',
  'Mystic Scroll':'scroll','Floating Orbs':'orb','Green Candle Sticks':'lantern',
  'Frozen Mandala':'flake','Enlightenment Aura':'sunlight'
}
export const eyeVariants: Record<string,string> = {
  'Ice Laser':'ice','Green Laser':'green','Blank White':'blank','Eye Patch':'patch',
  'Money Signs':'gold',Crossed:'cross',Squinting:'squint',Bloodshot:'wild',
  'Snow Goggles':'goggles','Clout Goggles':'goggles','Lofi Snow Goggles':'goggles',
  'Cyclops Glasses':'goggles',Cosmic:'ice','SMPTE Color Bar':'goggles','Matrix Code':'green',
  Mandala:'ice',Sharingan:'wild','DBZ Scouter':'patch','Third eye':'cross'
}
