import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSeedContent } from '../server/store.js';
import { validateContent } from '../public/js/schema.js';
import {
  buildRoadmap, checkEligibility, cleanAnswers, visibleQuestions, encodeAnswers, decodeAnswers,
} from '../public/js/engine.js';

const content = loadSeedContent();
const ids = (rm) => rm.programs.map((x) => x.program.id);

test('les données d’exemple sont valides', () => {
  assert.deepEqual(validateContent(content), []);
});

test('pas d’idée claire → MORAINE, Espace Initiative, étape 1', () => {
  const rm = buildRoadmap(content, { idea_clear: 'no' });
  assert.equal(ids(rm)[0], 'moraine');
  assert.equal(rm.organism.id, 'espace_initiative');
  assert.equal(rm.step.id, '1');
  assert.ok(rm.programs.length >= 2 && rm.programs.length <= 3);
});

test('accord BTS + apport personnel + agriculture → Itimad Intilak 1 en premier, avec ses documents', () => {
  const rm = buildRoadmap(content, {
    idea_clear: 'yes', activity: 'not_started', step: '3', funding_agreement: 'bts', training_done: ['none'],
    salaried_program: 'no', sector: 'agriculture_peche', needs: ['personal_contribution'],
  });
  assert.equal(ids(rm)[0], 'itimad_intilak_1');
  assert.ok(!ids(rm).includes('bip'), 'BIP n’est pas proposé à qui a déjà un accord de financement');
  assert.ok(rm.documents.some((d) => /CIN/.test(d.text.fr)));
  assert.ok(rm.nextStep.fr.includes('Espace Initiative'));
});

test('Itimad Intilak 1 n’est pas proposé pour le commerce (secteur exclu)', () => {
  const rm = buildRoadmap(content, { idea_clear: 'yes', funding_agreement: 'bts', sector: 'commerce', needs: ['personal_contribution'] });
  assert.ok(!ids(rm).includes('itimad_intilak_1'));
  assert.equal(checkEligibility(content.programs.find((p) => p.id === 'itimad_intilak_1'), { funding_agreement: 'bts', sector: 'commerce' }).status, 'ko');
});

test('activité de moins de 3 ans avec formation → bourse d’accompagnement et suivi', () => {
  const rm = buildRoadmap(content, { idea_clear: 'yes', activity: 'lt3', training_done: ['cree'] });
  assert.deepEqual(ids(rm).slice(0, 2), ['bourse_accompagnement', 'visites_suivi']);
});

test('BIP : idée, sans emploi salarié, non démarré, sans CEFE ni CREE', () => {
  const base = { idea_clear: 'yes', activity: 'not_started', salaried_program: 'no', training_done: ['none'], funding_agreement: 'no' };
  assert.ok(ids(buildRoadmap(content, base)).includes('bip'));
  assert.ok(!ids(buildRoadmap(content, { ...base, training_done: ['cefe'] })).includes('bip'));
});

test('2 à 3 programmes toujours (programmes par défaut si besoin)', () => {
  for (const answers of [{}, { sector: 'autre' }, { idea_clear: 'yes', activity: 'gt3' }]) {
    const n = buildRoadmap(content, answers).programs.length;
    assert.ok(n >= 2 && n <= 3, `${JSON.stringify(answers)} → ${n}`);
  }
});

test('les questions conditionnelles sont masquées et nettoyées', () => {
  const visible = visibleQuestions(content, { idea_clear: 'no' }).map((q) => q.id);
  assert.ok(!visible.includes('funding_agreement'));
  const cleaned = cleanAnswers(content, { idea_clear: 'no', funding_agreement: 'bts', sector: 'inconnu' });
  assert.deepEqual(cleaned, { idea_clear: 'no' });
});

test('lien partageable : encodage et décodage', () => {
  const a = { idea_clear: 'yes', needs: ['funding', 'space'] };
  assert.deepEqual(decodeAnswers(encodeAnswers(a)), a);
  assert.equal(decodeAnswers('%%%'), null);
});
