/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — CPU AI 상태 머신 (밸런스 개편 V2.0)
 *  - 상태: 대기(IDLE) · 접근(APPROACH) · 거리유지(KEEP) · 공격(ATTACK) ·
 *          방어(BLOCK) · 회피(DODGE) · 반격(COUNTER) · 궁극기(ULTIMATE)
 *  - 난이도 EASY / NORMAL / HARD — 반응 지연·공격 간격·방어/회피/반격 확률
 *  - 투사체 실시간 감지 → 전방 회피(파고들기) / 점프 / 가드 선택
 *  - 근접은 전방 회피로 접근, 원거리는 과열(HEAT) 관리, 약공격 히트 캔슬 콤보
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const C = FH.DATA.COMBAT;

  function neutral(m) {
    return m.state === 'idle' || m.state === 'walk' || m.state === 'run' || m.state === 'jump';
  }

  function createAI(diffId) {
    const diff = FH.DATA.AI_DIFF[diffId] || FH.DATA.AI_DIFF.NORMAL;
    return {
      diff: diff, mode: 'idle', timerF: 0,
      attackCdF: 40 + Math.floor(Math.random() * 40),
      blockF: 0, pendingBlock: 0, pendingDodge: 0,
      seenAttack: -1, strafeDir: Math.random() < 0.5 ? 1 : -1, strafeF: 0,
      ultWaitF: 40 + Math.floor(Math.random() * 80),
      thinkF: 0, moveX: 0, moveZ: 0,
      swapCheckF: 120 + Math.floor(Math.random() * 120), assistDelay: 0,
      projReactCd: 0, rushCd: 0, chainSerial: -1, chainOk: false
    };
  }

  const ZERO = { mx: 0, mz: 0 };

  function think(battle, m) {
    const ai = m.ai;
    const inp = { mx: 0, mz: 0, jump: false, block: false, light: false, heavy: false, special: false, dodge: false, ultimate: false, assist: false, swap: -1 };
    if (!ai) return inp;
    const diff = ai.diff;
    if (ai.attackCdF > 0) ai.attackCdF--;
    if (ai.ultWaitF > 0) ai.ultWaitF--;
    if (ai.swapCheckF > 0) ai.swapCheckF--;
    if (ai.projReactCd > 0) ai.projReactCd--;
    if (ai.rushCd > 0) ai.rushCd--;

    const enemy = battle.enemyActive(m.side);
    if (!enemy || !enemy.alive || battle.state !== 'fight') return inp;

    const dx = enemy.pos.x - m.pos.x, dz = enemy.pos.z - m.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const ux = dx / dist, uz = dz / dist;
    const melee = m.hero.style === 'melee';
    const stretch = m.hero.trait.key === 'stretch';
    const reach = melee ? 2.05 * (m.hero.stats.reach || 1) * (stretch ? 1.35 : 1) : 7.4;
    const pref = melee ? 1.45 : 5.6;   /* [Phase 2 근접 개편] 근접 선호 거리 1.85m → 1.45m (붙어서 싸우는 근접 흐름) */
    const guardOk = m.guard > m.guardMax * 0.28;
    const locked = !melee && m.overheatF > 0;
    const hot = !melee && m.heat >= 4.0;

    // 0) 근접 약공격 히트 캔슬 체인: 적중 후 후딜을 캔슬해 약→약→약 진콤보
    if (m.state === 'light' && m.hasHit && m.cancelF > 0) {
      if (ai.chainSerial !== m.attackSerial) {
        ai.chainSerial = m.attackSerial;
        ai.chainOk = dist <= reach + 0.5 && Math.random() < 0.35 + diff.punishChance * 0.6 && m.comboCount < 6;
      }
      if (ai.chainOk && dist <= reach + 0.5) {
        inp.mx = ux; inp.mz = uz;
        if (m.cd.special <= 0 && m.comboCount >= 3 && Math.random() < 0.5) inp.special = true;
        else inp.light = true;
        return inp;
      }
    }

    // 1) 방어 유지 중
    if (ai.blockF > 0) {
      ai.blockF--;
      inp.block = true;
      // 가드가 바닥나면 방어를 풀고 회피로 전환
      if (!guardOk) {
        ai.blockF = 0; inp.block = false;
        if (m.cd.dodge <= 0 && neutral(m)) { inp.dodge = true; inp.mx = melee ? ux * 0.6 - uz * 0.6 : -ux; inp.mz = melee ? uz * 0.6 + ux * 0.6 : -uz; return inp; }
      }
      // 방어 중 상대가 빈틈이면 반격
      if (ai.blockF < 14 && diff.punishChance > 0.4 && enemy.state !== 'hit' && dist < reach + 1.2 && ai.attackCdF <= 0 && Math.random() < 0.08) {
        ai.blockF = 0; inp.block = false; inp.heavy = true; ai.attackCdF = diff.attackGapF;
      }
      return inp;
    }

    // 2) 투사체 실시간 감지 → 전방 회피(관통·파고들기) / 측면 회피 / 점프 / 가드
    if (ai.projReactCd <= 0) {
      let threat = null, tDist = 99;
      const projList = battle.projectiles;
      for (let i = 0; i < projList.length; i++) {
        const p = projList[i];
        if (p.dead || p.side === m.side) continue;
        const qx = m.pos.x - p.pos.x, qz = m.pos.z - p.pos.z;
        const qd = Math.hypot(qx, qz);
        if (qd > 5.8 || qd >= tDist) continue;
        if ((qx * p.dir.x + qz * p.dir.z) > 0.15) { tDist = qd; threat = p; }
      }
      if (threat) {
        ai.projReactCd = Math.max(3, Math.round(diff.reactF * 0.5));
        if (Math.random() < diff.projReact) {
          const canDodge = m.cd.dodge <= 0 && neutral(m) && m.recoverF <= 0;
          const normalBolt = threat.move.type === 'bolt' && threat.move.kind !== 'special';
          if (canDodge && (dist > 1.6 || !guardOk)) {
            inp.dodge = true;
            if (melee) { inp.mx = ux; inp.mz = uz; }                              // 전방 회피로 파고들며 투사체 관통
            else { inp.mx = -uz * ai.strafeDir; inp.mz = ux * ai.strafeDir; }     // 원거리는 측면 회피
            ai.projReactCd = 16;
            return inp;
          }
          if (guardOk && Math.random() < diff.blockChance) {
            inp.block = true; ai.blockF = 12 + Math.floor(Math.random() * 12);
            return inp;
          }
          if (normalBolt && m.grounded && tDist < 3.2 && Math.random() < diff.jumpChance + 0.2) {
            inp.jump = true; inp.mx = ux * 0.5; inp.mz = uz * 0.5;
            return inp;
          }
        }
      }
    }

    // 3) 상대 공격 선딜에 반응 (회피/방어)
    const es = enemy.state;
    if ((es === 'light' || es === 'heavy' || es === 'special' || es === 'ultimate') && enemy.move) {
      const startup = enemy.move.startup || 10;
      if (enemy.stateF <= startup + 2 && ai.seenAttack !== enemy.attackSerial) {
        ai.seenAttack = enemy.attackSerial;
        const inThreat = es === 'special' || es === 'ultimate' ? dist < 9.5 : dist < (melee ? 3.2 : 8.0);
        if (inThreat && Math.random() < diff.dodgeChance + diff.blockChance) {
          const r = Math.random();
          const react = Math.max(2, Math.round(diff.reactF * 0.55));
          if (r < diff.dodgeChance && m.cd.dodge <= 0) { ai.pendingDodge = react; }
          else if (guardOk) { ai.pendingBlock = react; ai.blockF = 18 + Math.floor(Math.random() * 16); }
        }
      }
    }
    if (ai.pendingDodge > 0) {
      if (--ai.pendingDodge === 0 && m.cd.dodge <= 0 && neutral(m) && m.recoverF <= 0) {
        inp.dodge = true;
        if (melee) { inp.mx = -uz * 0.7 + ux * 0.3; inp.mz = ux * 0.7 + uz * 0.3; } // 대각 측면 회피(반격 각)
        else { inp.mx = -ux; inp.mz = -uz; }
        return inp;
      }
    }
    if (ai.pendingBlock > 0) {
      if (--ai.pendingBlock === 0 && neutral(m) && guardOk) { ai.blockF = Math.max(ai.blockF, 16); inp.block = true; return inp; }
    }

    // 4) 궁극기
    if (m.gauge >= C.ULT_MAX && dist <= C.ULT_MIN_RANGE && neutral(m) && ai.ultWaitF <= 0) {
      if (Math.random() < 0.05 + diff.ultChance * 0.12) { inp.ultimate = true; return inp; }
      ai.ultWaitF = 45;
    }

    // 5) 반격 — 상대가 피격/경직/기상/가드 브레이크 중
    const vulnerable = enemy.state === 'hit' || enemy.state === 'knockback' || enemy.state === 'knockdown' || enemy.state === 'getup' || enemy.state === 'guardBreak';
    if (vulnerable && dist < reach + 1.8 && ai.attackCdF <= 0 && Math.random() < diff.punishChance * 0.35) {
      inp.mx = ux; inp.mz = uz;
      if (dist <= reach + 0.15 && !locked) {
        if (m.cd.special <= 0 && Math.random() < 0.5) inp.special = true;
        else inp.heavy = true;
        ai.attackCdF = diff.attackGapF;
        return inp;
      }
      return inp;
    }

    // 6) 근접 접근 보조 — [Phase 2 근접 개편] 돌진 특수기(갭 클로저) 우선 · 전방 회피로 거리 좁히기
    if (melee && dist > 2.3 && neutral(m) && m.recoverF <= 0) {
      const spKind = (m.hero.special || {}).kind;
      if (m.cd.special <= 0 && spKind === 'dash' && dist < 6.4 && Math.random() < 0.40 + diff.specialChance * 0.8) {
        inp.special = true; ai.attackCdF = Math.round(diff.attackGapF * 0.6);
        return inp;
      }
      if (dist > 3.2 && ai.rushCd <= 0 && m.cd.dodge <= 0) {
        ai.rushCd = 14 + Math.floor(Math.random() * 18);
        if (Math.random() < 0.5 + diff.rushDodge * 0.4) {
          inp.dodge = true; inp.mx = ux; inp.mz = uz;
          return inp;
        }
      }
    }

    // 7) 위치 선정 (접근 / 거리유지 / 스트레이프)
    let mx = 0, mz = 0;
    if (dist > pref + 0.45) {
      mx = ux; mz = uz; ai.mode = 'approach';
      if (!melee && dist < reach - 0.6) { mx = 0; mz = 0; }
    } else if (dist < pref - 0.55) {
      // [Phase 2 근접 개편] 근접은 뒤로 빠지며 거리 벌리기(카이팅) 대신 측면 스텝으로 붙어서 싸운다
      if (melee) { mx = -uz * ai.strafeDir * 0.6; mz = ux * ai.strafeDir * 0.6; }
      else { mx = -ux; mz = -uz; }
      ai.mode = 'keep';
    } else {
      ai.mode = 'keep';
      if (--ai.strafeF <= 0) { ai.strafeF = 50 + Math.floor(Math.random() * 70); ai.strafeDir *= -1; if (Math.random() < 0.3) ai.strafeDir = 0; }
      if (ai.strafeDir !== 0 && Math.random() < diff.strafeChance + 0.2) {
        mx = -uz * ai.strafeDir * 0.8; mz = ux * ai.strafeDir * 0.8;
      }
    }
    inp.mx = mx; inp.mz = mz;

    // 8) 공격 결정 (원거리는 과열 잠금·과열 임박 시 사격 보류)
    if (neutral(m) && ai.attackCdF <= 0) {
      const canMelee = melee && dist <= reach + 0.65;   /* [Phase 2 근접 개편] 스텝인(최대 0.85m) 포함 발동 거리 */
      const canRanged = !melee && dist <= reach + 0.3 && dist >= 1.8 && !locked && !hot;
      if (canMelee || canRanged) {
        const r = Math.random();
        if (m.cd.special <= 0 && r < diff.specialChance) inp.special = true;
        else if (r < diff.specialChance + diff.heavyChance) inp.heavy = true;
        else inp.light = true;
        ai.attackCdF = Math.round(diff.attackGapF * (0.75 + Math.random() * 0.55));
        return inp;
      }
      // 포인트 블랭크(근접이 붙은 원거리): 특수기 반격
      if (!melee && dist < 1.8 && m.cd.special <= 0 && Math.random() < 0.25) { inp.special = true; ai.attackCdF = diff.attackGapF; return inp; }
    }

    // 9) 3v3: 체력 낮으면 교체, 연계 공격
    if (battle.mode === '3v3') {
      const team = battle.teams[m.side];
      if (ai.assistDelay > 0) ai.assistDelay--;
      if (ai.assistDelay <= 0 && m.comboWindow > 0 && team.assistCd <= 0 && team.members.some(function (x) { return x.alive && x !== m; })) {
        if (Math.random() < 0.10 + diff.punishChance * 0.1) { inp.assist = true; ai.assistDelay = 40; }
      }
      if (ai.swapCheckF <= 0) {
        ai.swapCheckF = 90;
        if (m.hp / m.maxHp < 0.34 && team.swapCd <= 0 && neutral(m)) {
          let best = -1;
          for (let i = 0; i < team.members.length; i++) {
            const x = team.members[i];
            if (x !== m && x.alive && (best < 0 || x.hp > team.members[best].hp)) best = i;
          }
          if (best >= 0 && Math.random() < 0.5 + diff.punishChance * 0.3) inp.swap = best;
        }
      }
    }

    // 10) 가끔 점프 (근접 거리 좁히기)
    if (melee && dist > 3.2 && dist < 6.0 && neutral(m) && m.grounded && Math.random() < 0.0035) { inp.jump = true; inp.mx = ux; inp.mz = uz; }
    return inp;
  }

  FH.AI = { createAI: createAI, think: think, ZERO: ZERO };
})(window);
