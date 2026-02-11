const input = document.getElementById("scriptUpload");
const output = document.getElementById("returnList");

var rules = [];
window.fetch("./rules.json").then(x => { console.log(x); return x.json() }).then(x => rules = x);

var groups = {};
window.fetch("./groups.json").then(x => x.json()).then(x => groups = x);

input.onchange = (evt) => {
  console.log(rules);
  console.log(groups);
  
  if(!window.FileReader) return; // Browser is not compatible

  output.replaceChildren();

  const reader = new FileReader();

  reader.onload = (evt) => {
    if(evt.target.readyState != 2) return;
    if(evt.target.error) {
      alert('Error while reading file');
      return;
    }

    try {
      const filecontent = JSON.parse(evt.target.result);
      checkScript(filecontent);
    }
    catch (e) {
      if (e.name == 'SyntaxError') {
        alert('Error while parsing file');
      } else {
        throw e;
      }
    }
};

  reader.readAsText(evt.target.files[0]);
};

function parseRule(rule, script, outResult) {
  if (rule.missing) {
    let missing_result = {}
    if (passesPresenceCheck(script, rule.missing, missing_result)) return false;
    outResult["missing"] = missing_result["list"];
  }
  
  if (rule.present) {
    let present_result = {}
    if (!passesPresenceCheck(script, rule.present, present_result)) return false;
    outResult["present"] = present_result["list"];
  }
  
  if (rule.count) {
    let count_result = {}
    const count = countGroup(script, rule.count.characters, count_result);
    
    if (rule.count.gt && count <= rule.count.gt) return false;
    if (rule.count.lt && count >= rule.count.lt) return false;
    if (rule.count.eq && count != rule.count.eq) return false;
    outResult["count"] = count_result["list"];
  }
  console.log(outResult);
  
  return true;
}

function passesPresenceCheck(script, presence, outList) {
  let result;
  let hits = [];

  for (let grp of presence) {
    // AND all the groups
    result = false;

    for (let elt of grp) {
      // OR all the elements of the group
      let subHits = {};
      if (recursivePresence(elt, script, subHits)) {
        hits = hits.concat(subHits["list"]);
        result = true;
        break
      }
    }

    if (!result) return false;
  }
  outList["list"] = hits;

  return true;
}

function countGroup(script, group, outResult) {
  let total = 0;
  let hits = [];
  
  for (let elt of group) {
    // Count the presence of all the elements of the group in the script
    let subHits = {};
    total += recursivePresence(elt, script, subHits);
    if (total > 0) {
      hits = hits.concat(subHits["list"]);
    }
  }
  outResult["list"] = hits;

  return total;
}

function recursivePresence(char, script, outResult) {
  let total = 0;
  let hits = [];
  
  if (groups[char]) {
    for (var elt of groups[char]) {
      let subHits = {};
      total += recursivePresence(elt, script, subHits);
      hits = hits.concat(subHits["list"]);
    }
  }
  
  if (script.includes(char)) {
    total++;
    hits.push(char);
  }
  outResult["list"] = hits;
  return total;
}

function nameCase(name) {
  return name[0].toUpperCase() + name.slice(1).toLowerCase();
}

function niceList(list) {
  let output = "";
  if (list.length == 1) return nameCase(list[0]);
  list.forEach((w, i) => {
    output += nameCase(w);
    if (i == (list.length-2)) {
      output += " and ";
    } else if (i != (list.length-1)) {
      output += ", ";
    }
  });
  return output;

}

function doSubstitution(msg, result) {
  let words = msg.split(" ");
  let output = "";
  const punct = ";.,";
  for (word of words) {
    if (word[0] == "$") {
      let stem = word.slice(1);
      let after = "";
      if (punct.includes(stem.at(-1))) {
        after = stem.at(-1);
        stem = stem.slice(0, -1);
      }
      if (result[stem]) {
        output = output + niceList(result[stem]) + after + " ";
      } else {
        output = output + "?"+stem+"?" + after +" ";
      }
    } else {
      output = output + word + " ";
    }
  }
  return output;
}

function checkScript(scriptJson) {
  // Transform filecontent according to your specifications
  scriptJson = scriptJson.map((item) => {
    if (item.id === '_meta') {
      return {
        author: item.author,
        name: item.name,
        isOfficial: false,
        id: item.id,
      }
    } else {
      if (item.id) {
        return { id: item.id }
      } else {
        return { id: item }
      }
    }
  })

  console.log(scriptJson)
  scriptJson = scriptJson.filter((e) => e.id).map((e) => e.id)

  for (let elt of rules) {
    let result = {}
    if (parseRule(elt, scriptJson, result)) {
      const msg = document.createElement('li')

      if (elt.note) {
        msg.innerHTML = doSubstitution(elt.note, result);
      } else if (elt.warning) {
        msg.style.color = 'yellow';
        msg.innerHTML = doSubstitution(elt.warning, result);
      } else if (elt.error) {
        msg.style.color = 'red';
        msg.innerHTML = doSubstitution(elt.error, result);
      }

      output.appendChild(msg)
    }
  }
}

(function initDragAndDrop() {
  document.addEventListener('paste', (evt) => {
    output.replaceChildren(); // clear output element of any printed messages
    const pastedText = evt.clipboardData.getData('text/plain');
    try {
      const scriptJson = JSON.parse(pastedText);
      console.log({scriptJson})
      window.checkScript(scriptJson);
    } catch (err) {
      alert('Unable to detect script JSON, please try again.');
      console.error(err)
    }
  });

  const dragIn = (evt) => {
    input.classList.add('drag-active');
  }

  const dragOut = (evt) => {
    input.classList.remove('drag-active');
  }

  if (input) {
    input.addEventListener('dragenter', dragIn);
    input.addEventListener('dragleave', dragOut);
    input.addEventListener('drop', dragOut);
  }
})()
