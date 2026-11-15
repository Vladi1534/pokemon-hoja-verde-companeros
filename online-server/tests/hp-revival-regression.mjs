import assert from 'node:assert/strict';
import {LocalGame, newPersonal} from '../browser/local-engine.mjs';
import {newBattle, refreshBattle, resume} from '../server/battles.mjs';
import {createMon} from '../server/creatures.mjs';
import {battleFor} from '../server/service.mjs';

// Two real KOs of the same Pokémon, with a bag action and a save/reload between
// them. Seismic Toss at level 50 deals exactly 50 damage to either target.
let game = new LocalGame(newPersonal('Revivir QA', 7));
const lead = createMon(7, 6, game.member.id, {
  ivs: {hp:16, atk:16, def:16, spa:16, spd:16, spe:16},
  moves: [{id:33, pp:35}],
});
Object.assign(lead, {hp:1, status:'psn'});
const reserve = createMon(143, 100, game.member.id, {moves:[{id:133, pp:20}]});
reserve.hp = 70;
game.member.party = [lead, reserve];
game.member.bag.revive = 1;
const now = Date.now();
const sim = newBattle(game.row.state, {
  kind:'coop', players:[game.member.id],
  encounter:{kind:'trainer', name:'Machamp de prueba', team:[[68, 50]]},
}, now);
const foe = sim.p2.active[0];
const toss = sim.dex.moves.get('seismictoss');
foe.set.moves = [toss.name];
foe.baseMoveSlots = [{id:toss.id, move:toss.name, pp:toss.pp, maxpp:toss.pp, target:toss.target, disabled:false, used:false}];
foe.moveSlots = structuredClone(foe.baseMoveSlots);
foe.ability = foe.baseAbility = 'noguard';
sim.makeRequest('move');
refreshBattle(game.row.state, sim, now);

const battle = () => game.state().battle;
const teamEntry = uid => battle().you.team.find(p => p.uid === uid);
function act(action, args) {
  const b = battle();
  return game.dispatch({action, battle:b.id, turn:b.turn, forceSwitch:b.you.forceSwitch, ...args});
}
function switchTo(uid) {
  const slot = battle().you.team.findIndex(p => p.uid === uid) + 1;
  assert.ok(slot > 0, 'destination exists after the simulator reorders its team');
  return act('choose', {choice:`switch ${slot}`});
}

act('choose', {choice:'move 1'});
assert.equal(teamEntry(lead.uid).hp, 0);
assert.equal(teamEntry(lead.uid).fainted, true);
assert.equal(battle().you.forceSwitch, true);
switchTo(reserve.uid);
act('battle_item', {item:'revive', mon:lead.uid});
assert.equal(game.member.bag.revive, 0);
assert.equal(teamEntry(reserve.uid).hp, 20, 'the foe used its turn during Revive');
assert.equal(teamEntry(lead.uid).hp, 11);
assert.equal(teamEntry(lead.uid).fainted, false);
assert.equal(teamEntry(lead.uid).status, '');

game = new LocalGame(null, JSON.parse(JSON.stringify(game.snapshot())));
assert.equal(teamEntry(lead.uid).hp, 11, 'the revived Pokémon survives a full save and reload');
switchTo(lead.uid);
assert.equal(teamEntry(lead.uid).hp, 0, 'the second lethal hit stops at 0 PS (3.2.0: −39)');
assert.equal(teamEntry(lead.uid).fainted, true);
assert.equal(battle().you.forceSwitch, true);
assert.equal(battle().ended, false, 'Snorlax still has 20 PS');
const restored = resume({battle:battleFor(game.row.state, game.member)});
assert.equal(restored.p1.pokemonLeft, 1);
assert.equal(restored.log.filter(line => line === '|faint|p1a: Squirtle').length, 2);
const exposed = battle().you.team.concat(battle().sides.flatMap(s => s.active));
assert.ok(exposed.every(p => p.hp >= 0), 'neither the private nor the public HUD receives negative PS');

switchTo(reserve.uid);
act('choose', {choice:'move 1'}); // Amnesia cannot KO Machamp.
assert.equal(battle().result, 'defeat', 'the last legitimate KO is a defeat, never a victory');
assert.ok(game.member.party.every(p => p.hp > 0), 'the party recovers at the Pokémon Center');
console.log('PASS poisoned lead, Revive on the bench, save/reload, second KO, forced switch and real defeat');
