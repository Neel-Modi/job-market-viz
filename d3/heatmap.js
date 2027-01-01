// skills heatmap: rows are groups (or the occupations inside the open group), columns are the 17 BLS skills
// color = the skill score, 1 to 5

var heatSvg = d3.select("#svgHeatmap")
var heatMargin = { top: 175, left: 285 }
var cellW = 34
var maxRows = 25

// the 17 BLS skill categories. BLS lists them alphabetically, so I put them in four blocks of my own
// (thinking, people, work style, physical) to keep similar skills next to each other
var skillList = [
    ["Critical and analytical thinking", "Thinking"], ["Problem solving and decision making", "Thinking"],
    ["Mathematics", "Thinking"], ["Science", "Thinking"],
    ["Computers and information technology", "Thinking"], ["Writing and reading", "Thinking"],
    ["Speaking and listening", "People"], ["Interpersonal", "People"], ["Customer service", "People"],
    ["Leadership", "People"], ["Project management", "People"],
    ["Adaptability", "Work style"], ["Creativity and innovation", "Work style"], ["Detail oriented", "Work style"],
    ["Fine motor", "Physical"], ["Mechanical", "Physical"], ["Physical strength and stamina", "Physical"]
]

// x position of every column. there is a small gap each time the category changes
var skillX = []
var xNow = heatMargin.left
for (var i = 0; i < skillList.length; i++) {
    if (i > 0 && skillList[i][1] != skillList[i - 1][1])
        xNow += 5
    skillX.push(xNow)
    xNow += cellW
}

// which skill the rows are sorted by. null = default order
var sortSkill = null

function drawHeatmap() {
    heatSvg.selectAll("*").remove()

    // build the list of rows. each row is {label, key, isGroup, scores}
    var rows = []
    var title = "Skill scores by occupation group"
    if (selectedGroup == null) {
        for (var i = 0; i < groupSkills.length; i++) {
            var g = groupSkills[i]
            rows.push({ label: g.group, key: g.group_code, isGroup: true, scores: g })
        }
    }
    else {
        var inGroup = occupations.filter(function(d) {
            return d.group_code == selectedGroup && passesFilter(d)
        })
        // a group can have 100 occupations, which will not fit. keep the ones with the most workers
        inGroup.sort(function(a, b) { return b.emp_2025 - a.emp_2025 })
        var total = inGroup.length
        var keep = inGroup.slice(0, maxRows)
        // but make sure the selected occupation is always in the list
        var sel = occByCode[selectedOcc]
        if (sel != undefined && !keep.includes(sel) && inGroup.includes(sel))
            keep[keep.length - 1] = sel
        for (var i = 0; i < keep.length; i++)
            rows.push({ label: keep[i].title, key: keep[i].code, isGroup: false, scores: skillRows[keep[i].code] })

        var groupName = occupations.filter(function(d) { return d.group_code == selectedGroup })[0].group
        title = "Skill scores: " + groupName
        if (total > maxRows)
            title += " (the " + maxRows + " largest of " + total + " occupations)"
    }
    d3.select("#heatmapTitle").text(title)

    if (sortSkill != null)
        rows.sort(function(a, b) { return b.scores[sortSkill] - a.scores[sortSkill] })

    var cellH = 19
    function rowY(i) { return heatMargin.top + i * cellH }

    // one group per row, then one rect per skill inside it
    var rowGroups = heatSvg.append("g")
        .selectAll("g")
        .data(rows)
        .join("g")
        .attr("class", "heatRow")
        .attr("transform", function(d, i) { return `translate(0,${ rowY(i) })` })

    rowGroups.selectAll("rect")
        .data(function(row) {
            return skillList.map(function(s, j) {
                return { row: row, skill: s[0], x: skillX[j], value: +row.scores[s[0]] }
            })
        })
        .join("rect")
        .attr("x", function(d) { return d.x })
        .attr("width", cellW - 1)
        .attr("height", cellH - 1)
        .attr("fill", function(d) { return skillColor(d.value) })
        .on("mousemove", function(event, d) {
            showTooltip(event, "<b>" + d.row.label + "</b><br>" + d.skill + ": " + d.value.toFixed(1) + " out of 5")
        })
        .on("mouseout", hideTooltip)

    // row labels on the left. clicking one selects that group or occupation
    rowGroups.append("text")
        .attr("x", heatMargin.left - 6)
        .attr("y", cellH - 6)
        .attr("text-anchor", "end")
        .attr("font-size", "11px")
        .attr("font-weight", function(d) { return d.key == selectedOcc ? "bold" : "normal" })
        .text(function(d) { return d.label.length > 50 ? d.label.substring(0, 49) + "." : d.label })
        .on("click", function(event, d) {
            if (d.isGroup) {
                selectedGroup = d.key
                updateAll()
            }
            else {
                selectOcc(d.key)
            }
        })

    // skill names across the top, tilted so they fit. click to sort by that skill
    heatSvg.append("g")
        .selectAll("text")
        .data(skillList)
        .join("text")
        .attr("class", "skillLabel")
        .attr("transform", function(d, i) {
            return `translate(${ skillX[i] + cellW / 2 + 3 },${ heatMargin.top - 5 }) rotate(-55)`
        })
        .attr("font-size", "10px")
        .attr("font-weight", function(d) { return d[0] == sortSkill ? "bold" : "normal" })
        .attr("fill", function(d) { return d[0] == sortSkill ? "#e6550d" : "#222" })
        .text(function(d) { return d[0] })
        .on("click", function(event, d) {
            // clicking the same skill again goes back to the default order
            sortSkill = (sortSkill == d[0]) ? null : d[0]
            drawHeatmap()
        })

    // block names under the columns
    var bottom = rowY(rows.length) + 12
    var cats = d3.groups(skillList.map(function(s, j) { return { cat: s[1], x: skillX[j] } }), function(d) { return d.cat })
    heatSvg.append("g")
        .selectAll("text")
        .data(cats)
        .join("text")
        .attr("x", function(c) { return (c[1][0].x + c[1][c[1].length - 1].x + cellW) / 2 })
        .attr("y", bottom)
        .attr("text-anchor", "middle")
        .attr("font-size", "10px")
        .attr("fill", "#555")
        .text(function(c) { return c[0] })

    // color key in the bottom left: 1, 2, 3, 4, 5
    var key = heatSvg.append("g").attr("transform", `translate(20,${ bottom - 10 })`)
    key.selectAll("rect")
        .data([1, 2, 3, 4, 5])
        .join("rect")
        .attr("x", function(d) { return 70 + (d - 1) * 22 })
        .attr("width", 21)
        .attr("height", 12)
        .attr("fill", function(d) { return skillColor(d) })
    key.selectAll(".keyText")
        .data([1, 2, 3, 4, 5])
        .join("text")
        .attr("class", "keyText")
        .attr("x", function(d) { return 70 + (d - 1) * 22 + 10 })
        .attr("y", 10)
        .attr("text-anchor", "middle")
        .attr("font-size", "9px")
        .attr("fill", function(d) { return d >= 4 ? "white" : "#222" })
        .text(function(d) { return d })
    key.append("text").attr("x", 0).attr("y", 10).attr("font-size", "10px").text("Skill score")

    // shrink or grow the svg to fit however many rows there are
    heatSvg.attr("height", bottom + 16)
}
