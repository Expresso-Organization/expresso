const OLD = "데이터 분석가 문가령 포";
const leaves = S.$$("aside *").filter((n) => n.children.length === 0 && n.textContent.includes(OLD));
return leaves.map((leaf) => {
  let row = leaf.parentElement;
  const chain = [];
  while (row.parentElement && row.parentElement.textContent.trim() === row.textContent.trim()) { chain.push(row.tagName + "." + String(row.className).slice(0, 30)); row = row.parentElement; }
  return { leaf: leaf.tagName + "." + String(leaf.className).slice(0, 40), chain, row: row.tagName + "." + String(row.className).slice(0, 50), rowText: row.textContent.slice(0, 60), parent: row.parentElement.tagName + "." + String(row.parentElement.className).slice(0, 50), siblings: row.parentElement.children.length };
});
