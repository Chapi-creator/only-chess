import { Chess } from 'chess.js'
import { concepts, gambits, puzzles } from '../src/data/content.js'
import { checkDrills, mateDrills } from '../src/data/mates.js'
import { openings } from '../src/data/library.js'

const strip = (san) => san.replace(/[+#!?]/g, '')
let errors = 0

console.log(
  `Gambitos: ${gambits.length} · Tácticas: ${puzzles.length} · Mates: ${mateDrills.length} · Jaques: ${checkDrills.length} · Aperturas: ${openings.length}`,
)

for (const gambit of gambits) {
  const game = new Chess()
  for (const san of gambit.line) {
    try {
      game.move(strip(san))
    } catch (error) {
      errors += 1
      console.log(`❌ ${gambit.name}: jugada ilegal "${san}" (${error.message})`)
      break
    }
  }
  if (game.turn() === gambit.side) {
    errors += 1
    console.log(`❌ ${gambit.name}: la línea no termina con una jugada de su lado (${gambit.side})`)
  }
  console.log(`✔ ${gambit.name}: ${gambit.line.length} jugadas legales`)
}

for (const opening of openings) {
  const game = new Chess()
  let ok = true
  for (const san of opening.line) {
    try {
      game.move(strip(san))
    } catch (error) {
      ok = false
      errors += 1
      console.log(`❌ ${opening.name}: jugada ilegal "${san}" (${error.message})`)
      break
    }
  }
  if (ok) console.log(`✔ ${opening.name}: ${opening.line.length} jugadas legales`)
}

for (const puzzle of puzzles) {
  const game = new Chess()
  let ok = true
  for (const san of puzzle.setup) {
    try {
      game.move(strip(san))
    } catch (error) {
      ok = false
      errors += 1
      console.log(`❌ ${puzzle.title}: setup ilegal "${san}" (${error.message})`)
      break
    }
  }
  if (!ok) continue
  for (const san of puzzle.solution) {
    try {
      game.move(strip(san))
    } catch (error) {
      ok = false
      errors += 1
      console.log(`❌ ${puzzle.title}: solución ilegal "${san}" (${error.message})`)
      break
    }
  }
  if (!ok) continue
  const status = game.isCheckmate() ? 'mate' : game.isCheck() ? 'jaque' : 'sin jaque final'
  console.log(`✔ ${puzzle.title}: termina en ${status}`)
}

for (const drill of mateDrills) {
  let game
  try {
    game = new Chess(drill.fen)
  } catch (error) {
    errors += 1
    console.log(`❌ ${drill.title}: FEN inválida (${error.message})`)
    continue
  }
  if (game.isCheck()) {
    errors += 1
    console.log(`❌ ${drill.title}: la posición inicial ya está en jaque`)
  }
  try {
    game.move(strip(drill.solution))
  } catch (error) {
    errors += 1
    console.log(`❌ ${drill.title}: solución ilegal "${drill.solution}" (${error.message})`)
    continue
  }
  if (!game.isCheckmate()) {
    errors += 1
    console.log(`❌ ${drill.title}: "${drill.solution}" no es mate`)
  } else {
    console.log(`✔ ${drill.title}: ${drill.solution} es mate`)
  }
}

for (const drill of checkDrills) {
  let game
  try {
    game = new Chess(drill.fen)
  } catch (error) {
    errors += 1
    console.log(`❌ ${drill.title}: FEN inválida (${error.message})`)
    continue
  }
  const checks = []
  for (const move of game.moves({ verbose: true })) {
    game.move(move)
    if (game.isCheck()) checks.push(move.san)
    game.undo()
  }
  if (checks.length === 0) {
    errors += 1
    console.log(`❌ ${drill.title}: no hay ningún jaque disponible`)
  } else {
    console.log(`✔ ${drill.title}: ${checks.length} jaques posibles (${checks.slice(0, 3).join(', ')})`)
  }
}

for (const concept of concepts) {
  const example = concept.example
  if (!example) continue
  try {
    const game = example.fen ? new Chess(example.fen) : new Chess()
    for (const san of example.line ?? []) game.move(strip(san))
    const lineLength = (example.line ?? []).length
    if (lineLength > 0 && (example.notes ?? []).length !== lineLength) {
      errors += 1
      console.log(
        `❌ ${concept.title}: ${lineLength} jugadas pero ${(example.notes ?? []).length} explicaciones`,
      )
      continue
    }
    if ((example.notes ?? []).some((note) => !note.trim())) {
      errors += 1
      console.log(`❌ ${concept.title}: hay una explicación vacía`)
      continue
    }
    const invalid = (example.highlights ?? []).filter((square) => !/^[a-h][1-8]$/.test(square))
    if (invalid.length > 0) {
      errors += 1
      console.log(`❌ ${concept.title}: casillas inválidas ${invalid.join(', ')}`)
      continue
    }
    console.log(`✔ ${concept.title}: ejemplo legal con ${example.highlights.length} casillas resaltadas`)
  } catch (error) {
    errors += 1
    console.log(`❌ ${concept.title}: ejemplo ilegal (${error.message})`)
  }
}

if (errors > 0) {
  console.log(`\n${errors} error(es) de contenido.`)
  process.exit(1)
}
console.log('\nTodo el contenido es legal en el tablero.')
