// Glosario concepto del libro (EN) → vocabulario de las pruebas (ES). Compartido por rules_coverage.js y build_indice.js
const G = [
  ['notoriedad', /notoriety/i, /notoriedad|\bnoto|\.cb\b|gainNoto|loseNoto/i], ['herida', /wound/i, /herida|wounds/i], ['curar', /\bheal/i, /cura|heal/i],
  ['dinero', /\$\s?\d|\bmoney\b|\bpay(s|ing)?\b|\bcosts?\b/i, /dinero|money|coste|cost|pag(a|o)/i], ['ingresos', /\bincome\b/i, /income|ingres/i],
  ['casa segura', /safe\s*house/i, /safehouse|casa segura|\bsh\b|sh[0-9]|shfree|shat/i], ['negocio', /\bbusiness/i, /negocio|\bbiz/i], ['contacto', /\bcontacts?\b/i, /contact/i],
  ['fixer', /fixer/i, /fixer/i], ['equipo', /equipment/i, /equip/i], ['activo', /\basset/i, /activo|asset|unlocked/i], ['banda', /\bgang/i, /banda|gang/i],
  ['policía', /police|officer/i, /polic|officer/i], ['evitar', /\bavoid/i, /evitar|avoid/i], ['viaje', /\btravel|\bmovement\b|\bmove[sd]?\b|\bmoving\b/i, /viaje|travel|\bmov|paso|step/i],
  ['PM', /movement points?|\bMP\b/i, /\bmp\b|\bpm\b/i], ['metro', /subway/i, /subway|metro/i], ['helipuerto', /heli(pad|copter|port)/i, /heli/i],
  ['agua', /ferry|\bwater\b|jet\s?ski|\blake|river/i, /ferry|agua|water|jetski/i], ['alcantarilla', /sewer/i, /sewer|alcantarilla/i],
  ['loseta', /\btiles?\b/i, /loseta|tile/i], ['ciudad', /\bcity\b|\bgrid\b|adjacent|neighbou?r/i, /ciudad|city|grow|adyacen|vecin/i], ['salida', /\bexit|escape/i, /\bexit|salida|escap/i],
  ['hospital', /hospital/i, /hospital/i], ['clínica', /clinic/i, /clinic|clínica/i], ['iglesia', /church/i, /church|iglesia/i], ['tienda', /\bstore|general store|shop/i, /store|tienda/i],
  ['taquilla', /locker/i, /locker|taquilla/i], ['misión', /mission/i, /misi/i], ['poder', /\bpowers?\b|abilit/i, /poder|power|habilidad|ability|\bab\b/i],
  ['disco', /extra action|\bdisc\b|\bdiscs\b/i, /disco|disc/i], ['orden de turno', /turn order/i, /orden de turno|\border\b/i], ['fase', /\bnight\b|\bdawn\b|\bday\b|\bphase\b/i, /noche|alba|\bday\b|fase|phase|\bpart\b/i],
  ['arresto', /arrest|handcuff|cuff/i, /arrest|cuff|esposa|detenid/i], ['patrulla', /patrol/i, /patrulla|patrol/i], ['Sandra', /sandra/i, /sandra/i], ['Costa', /costa\b|lt\.\s*costa/i, /costa/i],
  ['gasolina', /gas can|\bgas\b|gasoline/i, /\bgas\b|gascan|bidon/i], ['estrella', /\bstar\b|\bstars\b/i, /estrella|star/i], ['reserva', /\bsupply\b|\bpiles?\b|\bstacks?\b/i, /reserva|supply|pile|pila|stack/i],
  ['mazo/cartas', /\bdeck\b|\bshuffle|\bdraw\b|\bcards?\b/i, /mazo|deck|shuffle|barajar|\bdraw|robar|carta/i], ['puntuación', /victory|\bwin(s|ner)?\b|\bscore|\brank|end of the game|game end/i, /gana|victoria|rank|endgame|final|score|puntu/i],
  ['visitar', /\bvisit/i, /visit/i], ['robar', /\brob\b|robbery|steal/i, /rob|botín|loot/i], ['desbloquear', /unlock/i, /unlock|desbloq/i],
  ['descanso', /\brest(ing)?\b/i, /rest|descans/i], ['primeros auxilios', /first aid/i, /firstaid|primeros auxilios/i], ['médico', /\bmedic\b/i, /medic|médico/i],
  ['espacio/hueco', /\bspace\b|\bslot\b/i, /hueco|slot|espacio/i], ['jugador humano/IA', /solo|2-player|two-player|player count/i, /\bnp\b|human|solo|jugadores/i],
];
const RULE = /\b(must|may|cannot|can|do not|does not|don't|only|each|any|never|always|instead|if|when|after|before|gain|gains|lose|loses|pay|place|move|take|draw|discard|flip|heal|spend|receive|choose|reveal|remove|return|cannot|unless|until|at the end|at the start|whenever)\b/i;
module.exports = { G, RULE };
