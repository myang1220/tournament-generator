const formatSelect = document.getElementById("format");
const participantsInput = document.getElementById("participants");
const generateBtn = document.getElementById("generate");
const messageEl = document.getElementById("message");
const bracketRoot = document.getElementById("bracketRoot");
const controlsSection = document.getElementById("controls");
const editBtn = document.getElementById("editBtn");

let state = null;

generateBtn.addEventListener("click", () => {
  const names = participantsInput.value
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);

  if (names.length < 2) {
    setMessage("Please enter at least 2 teams/players.");
    bracketRoot.innerHTML = "";
    state = null;
    return;
  }

  setMessage("");
  const shuffled = shuffleArray(names);

  state =
    formatSelect.value === "single"
      ? createSingleElimination(shuffled)
      : createDoubleElimination(shuffled);

  settleBracket(state);
  renderBracket();
  
  // Hide controls and show edit button
  controlsSection.style.display = "none";
  editBtn.style.display = "block";
});

editBtn.addEventListener("click", () => {
  // Show controls and hide edit button
  controlsSection.style.display = "grid";
  editBtn.style.display = "none";
});

function setMessage(text) {
  messageEl.textContent = text;
}

function createParticipants(names) {
  return names.map((name, index) => ({
    id: `p-${index + 1}`,
    name,
  }));
}

function shuffleArray(values) {
  const output = [...values];
  for (let i = output.length - 1; i > 0; i -= 1) {
    const swapIndex = Math.floor(Math.random() * (i + 1));
    [output[i], output[swapIndex]] = [output[swapIndex], output[i]];
  }
  return output;
}

function lowerPowerOfTwo(value) {
  return 2 ** Math.floor(Math.log2(value));
}

function createMatch(id, bracket, round, index, source1, source2) {
  return {
    id,
    bracket,
    round,
    index,
    source1,
    source2,
    player1Id: null,
    player2Id: null,
    winnerId: null,
    loserId: null,
  };
}

function buildMainBracketEntrySources(participants, matchesById, orderedIds) {
  const totalTeams = participants.length;
  const mainSize = lowerPowerOfTwo(totalTeams);
  const playInCount = totalTeams - mainSize;
  const directCount = mainSize - playInCount;
  const playInRound = [];
  const slotSources = [];

  for (let index = 0; index < directCount; index += 1) {
    slotSources.push({ type: "participant", participantId: participants[index].id });
  }

  for (let index = 0; index < playInCount; index += 1) {
    const id = `P-R1-M${index + 1}`;
    const p1 = participants[directCount + index * 2];
    const p2 = participants[directCount + index * 2 + 1];
    matchesById[id] = createMatch(
      id,
      "P",
      1,
      index,
      { type: "participant", participantId: p1.id },
      { type: "participant", participantId: p2.id }
    );
    orderedIds.push(id);
    playInRound.push(id);
    slotSources.push({ type: "winner", matchId: id });
  }

  return {
    mainSize,
    playInRounds: playInRound.length ? [playInRound] : [],
    slotSources,
  };
}

function buildWinnersBracket(mainSize, slotSources, matchesById, orderedIds) {
  const roundsCount = Math.log2(mainSize);
  const winnersRounds = [];

  for (let round = 1; round <= roundsCount; round += 1) {
    const matchCount = mainSize / 2 ** round;
    const roundIds = [];

    for (let index = 0; index < matchCount; index += 1) {
      const id = `W-R${round}-M${index + 1}`;
      const source1 =
        round === 1
          ? slotSources[index * 2]
          : { type: "winner", matchId: winnersRounds[round - 2][index * 2] };
      const source2 =
        round === 1
          ? slotSources[index * 2 + 1]
          : { type: "winner", matchId: winnersRounds[round - 2][index * 2 + 1] };

      matchesById[id] = createMatch(id, "W", round, index, source1, source2);
      orderedIds.push(id);
      roundIds.push(id);
    }

    winnersRounds.push(roundIds);
  }

  return winnersRounds;
}

function createSingleElimination(names) {
  const participants = createParticipants(names);
  const matchesById = {};
  const orderedIds = [];
  const entry = buildMainBracketEntrySources(participants, matchesById, orderedIds);
  const winnersRounds = buildWinnersBracket(
    entry.mainSize,
    entry.slotSources,
    matchesById,
    orderedIds
  );

  return {
    type: "single",
    participants,
    mainSize: entry.mainSize,
    playInRounds: entry.playInRounds,
    matchesById,
    orderedIds,
    winnersRounds,
    losersRounds: [],
    finals: [winnersRounds[winnersRounds.length - 1][0]],
  };
}

function createDoubleElimination(names) {
  const participants = createParticipants(names);
  const matchesById = {};
  const orderedIds = [];
  const entry = buildMainBracketEntrySources(participants, matchesById, orderedIds);
  const winnersRounds = buildWinnersBracket(
    entry.mainSize,
    entry.slotSources,
    matchesById,
    orderedIds
  );
  const winnersRoundsCount = winnersRounds.length;
  const losersRounds = [];
  const playInMatchIds = entry.playInRounds.length ? entry.playInRounds[0] : [];

  if (winnersRoundsCount === 1) {
    return {
      type: "double",
      participants,
      mainSize: entry.mainSize,
      playInRounds: entry.playInRounds,
      matchesById,
      orderedIds,
      winnersRounds,
      losersRounds,
      losersStartRound: playInMatchIds.length ? 0 : 1,
      finals: [winnersRounds[0][0]],
    };
  }

  let losersRoundNumber = playInMatchIds.length ? 0 : 1;
  let currentLosersIds = [];

  // If there are play-in matches, create corresponding losers round 0
  if (playInMatchIds.length > 0) {
    const round0Ids = [];
    
    // Create same number of losers round 0 matches as play-in matches
    for (let i = 0; i < playInMatchIds.length; i++) {
      const id = `L-R0-M${i + 1}`;
      matchesById[id] = createMatch(
        id,
        "L",
        0,
        i,
        { type: "loser", matchId: playInMatchIds[i] }, // Play-in loser
        { type: "loser", matchId: winnersRounds[0][i] }  // Corresponding winners R1 loser
      );
      orderedIds.push(id);
      round0Ids.push(id);
    }
    
    losersRounds.push(round0Ids);
    currentLosersIds = round0Ids;
    losersRoundNumber = 1;
  }

  // Losers Round 1: Combine round 0 winners with remaining winners R1 losers
  const remainingWinnersR1Losers = winnersRounds[0].slice(playInMatchIds.length);
  
  // Create pool of all players for this round
  const allPlayersThisRound = [];
  
  // Add winners from losers round 0 (if they exist)
  currentLosersIds.forEach(round0MatchId => {
    allPlayersThisRound.push({ type: "winner", matchId: round0MatchId });
  });
  
  // Add remaining winners R1 losers
  remainingWinnersR1Losers.forEach(matchId => {
    allPlayersThisRound.push({ type: "loser", matchId });
  });
  
  // Create matches by pairing them up
  const losersRound1 = [];
  for (let i = 0; i < allPlayersThisRound.length / 2; i++) {
    const id = `L-R${losersRoundNumber}-M${i + 1}`;
    matchesById[id] = createMatch(
      id,
      "L",
      losersRoundNumber,
      i,
      allPlayersThisRound[i * 2],
      allPlayersThisRound[i * 2 + 1]
    );
    orderedIds.push(id);
    losersRound1.push(id);
  }
  
  // Handle odd player (bye)
  if (allPlayersThisRound.length % 2 === 1) {
    const id = `L-R${losersRoundNumber}-M${losersRound1.length + 1}`;
    matchesById[id] = createMatch(
      id,
      "L",
      losersRoundNumber,
      losersRound1.length,
      allPlayersThisRound[allPlayersThisRound.length - 1],
      null
    );
    orderedIds.push(id);
    losersRound1.push(id);
  }
  
  if (losersRound1.length > 0) {
    losersRounds.push(losersRound1);
    currentLosersIds = losersRound1;
    losersRoundNumber++;
  }

  // Continue with standard double elimination from winners round 2
  for (let wbRound = 2; wbRound <= winnersRoundsCount; wbRound++) {
    const winnersLosers = winnersRounds[wbRound - 1];

    // Meeting round: current losers survivors vs new losers from winners
    const meetingRound = [];
    for (let i = 0; i < Math.min(winnersLosers.length, currentLosersIds.length); i++) {
      const id = `L-R${losersRoundNumber}-M${i + 1}`;
      matchesById[id] = createMatch(
        id,
        "L",
        losersRoundNumber,
        i,
        { type: "winner", matchId: currentLosersIds[i] },
        { type: "loser", matchId: winnersLosers[i] }
      );
      orderedIds.push(id);
      meetingRound.push(id);
    }
    
    losersRounds.push(meetingRound);
    currentLosersIds = meetingRound;
    losersRoundNumber++;

    // Elimination round (if not final and more than 1 match)
    if (wbRound < winnersRoundsCount && currentLosersIds.length > 1) {
      const eliminationRound = [];
      for (let i = 0; i < currentLosersIds.length / 2; i++) {
        const id = `L-R${losersRoundNumber}-M${i + 1}`;
        matchesById[id] = createMatch(
          id,
          "L",
          losersRoundNumber,
          i,
          { type: "winner", matchId: currentLosersIds[i * 2] },
          { type: "winner", matchId: currentLosersIds[i * 2 + 1] }
        );
        orderedIds.push(id);
        eliminationRound.push(id);
      }
      losersRounds.push(eliminationRound);
      currentLosersIds = eliminationRound;
      losersRoundNumber++;
    }
  }

  const grandFinalId = "GF-R1-M1";
  const grandResetId = "GF-R2-M1";
  matchesById[grandFinalId] = createMatch(
    grandFinalId,
    "GF",
    1,
    0,
    { type: "winner", matchId: winnersRounds[winnersRounds.length - 1][0] },
    { type: "winner", matchId: currentLosersIds[0] }
  );
  orderedIds.push(grandFinalId);

  matchesById[grandResetId] = createMatch(
    grandResetId,
    "GF",
    2,
    0,
    { type: "reset-player1", matchId: grandFinalId },
    { type: "reset-player2", matchId: grandFinalId }
  );
  orderedIds.push(grandResetId);

  return {
    type: "double",
    participants,
    mainSize: entry.mainSize,
    playInRounds: entry.playInRounds,
    matchesById,
    orderedIds,
    winnersRounds,
    losersRounds,
    losersStartRound: playInMatchIds.length ? 0 : 1,
    finals: [grandFinalId, grandResetId],
  };
}

function resolveSource(stateObj, source) {
  if (!source) {
    return null;
  }

  if (source.type === "participant") {
    return source.participantId;
  }

  const sourceMatch = stateObj.matchesById[source.matchId];
  if (!sourceMatch) {
    return null;
  }

  if (source.type === "winner") {
    return sourceMatch.winnerId;
  }
  if (source.type === "loser") {
    return sourceMatch.loserId;
  }
  if (source.type === "reset-player1") {
    return sourceMatch.winnerId === sourceMatch.player2Id ? sourceMatch.player1Id : null;
  }
  if (source.type === "reset-player2") {
    return sourceMatch.winnerId === sourceMatch.player2Id ? sourceMatch.player2Id : null;
  }

  return null;
}

function settleBracket(stateObj) {
  let changed = true;

  while (changed) {
    changed = false;

    for (const matchId of stateObj.orderedIds) {
      const match = stateObj.matchesById[matchId];
      const nextPlayer1 = resolveSource(stateObj, match.source1);
      const nextPlayer2 = resolveSource(stateObj, match.source2);

      if (match.player1Id !== nextPlayer1) {
        match.player1Id = nextPlayer1;
        changed = true;
      }
      if (match.player2Id !== nextPlayer2) {
        match.player2Id = nextPlayer2;
        changed = true;
      }

      if (
        match.winnerId &&
        match.winnerId !== match.player1Id &&
        match.winnerId !== match.player2Id
      ) {
        match.winnerId = null;
        match.loserId = null;
        changed = true;
      }

      if (match.winnerId) {
        const computedLoser =
          match.winnerId === match.player1Id ? match.player2Id : match.player1Id;
        if (match.loserId !== computedLoser) {
          match.loserId = computedLoser;
          changed = true;
        }
      }
    }
  }
}

function chooseWinner(matchId, slot) {
  if (!state) {
    return;
  }

  const match = state.matchesById[matchId];
  if (!match || !match.player1Id || !match.player2Id) {
    return;
  }

  const selected = slot === 1 ? match.player1Id : match.player2Id;
  if (!selected) {
    return;
  }

  match.winnerId = selected;
  match.loserId = selected === match.player1Id ? match.player2Id : match.player1Id;
  settleBracket(state);
  renderBracket();
}

function getParticipantName(stateObj, participantId) {
  if (!participantId) {
    return "TBD";
  }
  const participant = stateObj.participants.find((item) => item.id === participantId);
  return participant ? participant.name : "TBD";
}

function renderRounds(title, roundIds, startRoundNumber = 1) {
  const section = document.createElement("section");
  section.className = "bracket-section";

  const heading = document.createElement("h2");
  heading.textContent = title;
  section.appendChild(heading);

  const roundsWrap = document.createElement("div");
  roundsWrap.className = "rounds";
  const roundsTrack = document.createElement("div");
  roundsTrack.className = "rounds-track";
  const matchElements = {};

  roundIds.forEach((matchIds, roundIndex) => {
    const roundEl = document.createElement("div");
    roundEl.className = "round";

    const roundTitle = document.createElement("h3");
    const currentRound = startRoundNumber + roundIndex;
    roundTitle.textContent = `Round ${currentRound}`;
    roundEl.appendChild(roundTitle);

    matchIds.forEach((matchId) => {
      const match = state.matchesById[matchId];
      const bothReady = Boolean(match.player1Id && match.player2Id);
      const matchEl = document.createElement("div");
      matchEl.className = "match";

      const p1Btn = document.createElement("button");
      p1Btn.className = `player-btn${match.winnerId === match.player1Id ? " selected" : ""}`;
      p1Btn.textContent = getParticipantName(state, match.player1Id);
      p1Btn.disabled = !bothReady;
      p1Btn.addEventListener("click", (e) => {
        e.preventDefault();
        chooseWinner(matchId, 1);
      });

      const p2Btn = document.createElement("button");
      p2Btn.className = `player-btn${match.winnerId === match.player2Id ? " selected" : ""}`;
      p2Btn.textContent = getParticipantName(state, match.player2Id);
      p2Btn.disabled = !bothReady;
      p2Btn.addEventListener("click", (e) => {
        e.preventDefault();
        chooseWinner(matchId, 2);
      });

      matchEl.appendChild(p1Btn);
      matchEl.appendChild(p2Btn);
      roundEl.appendChild(matchEl);
      matchElements[matchId] = matchEl;
    });

    roundsTrack.appendChild(roundEl);
  });

  roundsWrap.appendChild(roundsTrack);
  section.appendChild(roundsWrap);


  drawConnectors(roundsTrack, roundIds, matchElements);
  return section;
}

function renderFinals(finalIds) {
  const section = document.createElement("section");
  section.className = "bracket-section";

  const heading = document.createElement("h2");
  heading.textContent = "Final";
  section.appendChild(heading);

  const roundsWrap = document.createElement("div");
  roundsWrap.className = "rounds";
  const roundsTrack = document.createElement("div");
  roundsTrack.className = "rounds-track";
  const matchElements = {};

  finalIds.forEach((matchId, index) => {
    const roundEl = document.createElement("div");
    roundEl.className = "round";

    const roundTitle = document.createElement("h3");
    roundTitle.textContent = index === 0 ? "Grand Final" : "Reset Final (if needed)";
    roundEl.appendChild(roundTitle);

    const match = state.matchesById[matchId];
    const bothReady = Boolean(match.player1Id && match.player2Id);
    const matchEl = document.createElement("div");
    matchEl.className = "match final-match";

    const finalLabel = document.createElement("div");
    finalLabel.className = "final-label";
    finalLabel.textContent = index === 0 ? 
      (state.type === "double" ? "Grand Final" : "Championship") : 
      "Reset Final (if needed)";
    matchEl.appendChild(finalLabel);

    const p1Btn = document.createElement("button");
    p1Btn.className = `player-btn${match.winnerId === match.player1Id ? " selected" : ""}`;
    p1Btn.textContent = getParticipantName(state, match.player1Id);
    p1Btn.disabled = !bothReady;
    p1Btn.addEventListener("click", (e) => {
      e.preventDefault();
      chooseWinner(matchId, 1);
    });

    const p2Btn = document.createElement("button");
    p2Btn.className = `player-btn${match.winnerId === match.player2Id ? " selected" : ""}`;
    p2Btn.textContent = getParticipantName(state, match.player2Id);
    p2Btn.disabled = !bothReady;
    p2Btn.addEventListener("click", (e) => {
      e.preventDefault();
      chooseWinner(matchId, 2);
    });

    matchEl.appendChild(p1Btn);
    matchEl.appendChild(p2Btn);
    roundEl.appendChild(matchEl);
    roundsTrack.appendChild(roundEl);
    matchElements[matchId] = matchEl;
  });

  roundsWrap.appendChild(roundsTrack);
  section.appendChild(roundsWrap);

  const firstFinal = state.matchesById[finalIds[0]];
  const secondFinal = finalIds.length > 1 ? state.matchesById[finalIds[1]] : null;
  const championId = secondFinal
    ? secondFinal.winnerId ||
      (firstFinal.winnerId === firstFinal.player1Id ? firstFinal.winnerId : null)
    : firstFinal.winnerId;

  if (championId) {
    const championEl = document.createElement("p");
    championEl.className = "champion";
    championEl.textContent = `Champion: ${getParticipantName(state, championId)}`;
    section.appendChild(championEl);
  }

  drawConnectors(roundsTrack, [finalIds], matchElements);

  return section;
}

function drawConnectors(roundsTrack, roundIds, matchElements) {
  requestAnimationFrame(() => {
    const allRoundMatchIds = new Set(roundIds.flat());
    if (!allRoundMatchIds.size) {
      return;
    }

    const trackRect = roundsTrack.getBoundingClientRect();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "connector-layer");
    svg.setAttribute("width", `${Math.ceil(roundsTrack.scrollWidth)}`);
    svg.setAttribute("height", `${Math.ceil(roundsTrack.scrollHeight)}`);

    allRoundMatchIds.forEach((fromId) => {
      const fromEl = matchElements[fromId];
      if (!fromEl) {
        return;
      }

      const targets = Object.values(state.matchesById).filter((candidate) => {
        if (!allRoundMatchIds.has(candidate.id)) {
          return false;
        }
        return (
          (candidate.source1 &&
            candidate.source1.type === "winner" &&
            candidate.source1.matchId === fromId) ||
          (candidate.source2 &&
            candidate.source2.type === "winner" &&
            candidate.source2.matchId === fromId)
        );
      });

      targets.forEach((targetMatch) => {
        const toEl = matchElements[targetMatch.id];
        if (!toEl) {
          return;
        }

        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();
        const x1 = fromRect.right - trackRect.left;
        const y1 = fromRect.top + fromRect.height / 2 - trackRect.top;
        const x2 = toRect.left - trackRect.left;
        const y2 = toRect.top + toRect.height / 2 - trackRect.top;
        const midX = x1 + (x2 - x1) * 0.48;

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute(
          "d",
          `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
        );
        path.setAttribute("stroke", "rgba(125, 211, 252, 0.45)");
        path.setAttribute("stroke-width", "2");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke-linejoin", "miter");
        svg.appendChild(path);
      });
    });

    const existing = roundsTrack.querySelector(".connector-layer");
    if (existing) {
      existing.remove();
    }
    roundsTrack.prepend(svg);
  });
}

function renderBracket() {
  if (!state) {
    bracketRoot.innerHTML = "";
    return;
  }

  // Store current scroll positions
  const scrollPositions = new Map();
  const scrollableElements = bracketRoot.querySelectorAll('.rounds');
  scrollableElements.forEach((el, index) => {
    scrollPositions.set(index, {
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop
    });
  });

  bracketRoot.innerHTML = "";

  // Combine Round 0 and Winners Bracket (no finals, those are handled separately)
  const allMainRounds = [];
  if (state.playInRounds.length) {
    allMainRounds.push(...state.playInRounds);
  }
  allMainRounds.push(...state.winnersRounds);

  const startRound = state.playInRounds.length ? 0 : 1;
  bracketRoot.appendChild(renderRounds("Main Bracket", allMainRounds, startRound));

  if (state.type === "double" && state.losersRounds.length) {
    bracketRoot.appendChild(
      renderRounds("Losers Bracket", state.losersRounds, state.losersStartRound || 1)
    );
  }

  // Add finals as a separate section
  bracketRoot.appendChild(renderFinals(state.finals));

  // Restore scroll positions
  requestAnimationFrame(() => {
    const newScrollableElements = bracketRoot.querySelectorAll('.rounds');
    newScrollableElements.forEach((el, index) => {
      const savedPosition = scrollPositions.get(index);
      if (savedPosition) {
        el.scrollLeft = savedPosition.scrollLeft;
        el.scrollTop = savedPosition.scrollTop;
      }
    });
  });
}
