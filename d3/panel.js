// details panel on the right: numbers for the selected occupation (or group), its top skills,
// and the occupations with the most similar skills

var skillBarSvg = d3.select("#svgTopSkills")

// draws the five highest skills from a row of scores as horizontal bars
function drawTopSkills(scores) {
    skillBarSvg.selectAll("*").remove()
    if (scores == undefined)
        return

    var list = skillList.map(function(s) { return { skill: s[0], value: +scores[s[0]] } })
    list.sort(function(a, b) { return b.value - a.value })
    var top = list.slice(0, 5)

    // scores run from 1 to 5, so the bars start at 1
    var x = d3.scaleLinear().domain([1, 5]).range([0, 95])

    skillBarSvg.append("text")
        .attr("x", 0).attr("y", 12)
        .attr("font-size", "12px").attr("font-weight", "bold")
        .text("Highest skill scores (1 to 5)")
    var g = skillBarSvg.selectAll("g")
        .data(top)
        .join("g")
        .attr("transform", function(d, i) { return `translate(0,${ 22 + i * 24 })` })
    g.append("text")
        .attr("x", 215).attr("y", 13)
        .attr("text-anchor", "end").attr("font-size", "11px")
        .text(function(d) { return d.skill })
    g.append("rect")
        .attr("x", 221)
        .attr("width", function(d) { return x(d.value) })
        .attr("height", 17)
        .attr("fill", function(d) { return skillColor(d.value) })
    g.append("text")
        .attr("x", function(d) { return 221 + x(d.value) + 4 }).attr("y", 13)
        .attr("font-size", "11px")
        .text(function(d) { return d.value.toFixed(1) })
}

function drawPanel() {
    var body = d3.select("#panelBody")
    var simBox = d3.select("#similarBox")
    simBox.html("")

    // nothing selected: just say how to use the page
    if (selectedOcc == null && selectedGroup == null) {
        d3.select("#panelTitle").text("Details")
        body.html("<p>Click a group in the treemap or the heatmap to open it. Click a bubble or a box to see one occupation. " +
            "The search box at the top finds an occupation by name.</p>" +
            "<p>All occupations together: 170.3 million jobs in 2025, projected to grow 3.5% by 2035, with about 17.5 million openings a year.</p>")
        drawTopSkills(undefined)
        return
    }

    // a group is open but no occupation is picked: show totals for the group
    if (selectedOcc == null) {
        var inGroup = occupations.filter(function(d) { return d.group_code == selectedGroup })
        var emp25 = d3.sum(inGroup, function(d) { return d.emp_2025 })
        var emp35 = d3.sum(inGroup, function(d) { return d.emp_2035 })
        var growth = (emp35 - emp25) / emp25 * 100
        d3.select("#panelTitle").text(inGroup[0].group)
        body.html("<table>" +
            "<tr><td>Occupations</td><td>" + inGroup.length + "</td></tr>" +
            "<tr><td>Employment, 2025</td><td>" + commas(emp25) + "</td></tr>" +
            "<tr><td>Projected, 2035</td><td>" + commas(emp35) + "</td></tr>" +
            "<tr><td>Change</td><td>" + (growth > 0 ? "+" : "") + growth.toFixed(1) + "%</td></tr>" +
            "<tr><td>Openings per year</td><td>" + commas(d3.sum(inGroup, function(d) { return d.openings })) + "</td></tr>" +
            "</table><p>Click an occupation to see its details.</p>")
        var groupRow = groupSkills.filter(function(g) { return g.group_code == selectedGroup })[0]
        drawTopSkills(groupRow)
        return
    }

    var d = occByCode[selectedOcc]
    d3.select("#panelTitle").text(d.title)
    body.html("<table>" +
        "<tr><td>Group</td><td>" + d.group + "</td></tr>" +
        "<tr><td>Employment, 2025</td><td>" + commas(d.emp_2025) + "</td></tr>" +
        "<tr><td>Projected, 2035</td><td>" + commas(d.emp_2035) + "</td></tr>" +
        "<tr><td>Change</td><td>" + (d.change_jobs > 0 ? "+" : "") + commas(d.change_jobs) + " jobs (" + (d.change_pct > 0 ? "+" : "") + d.change_pct + "%)</td></tr>" +
        "<tr><td>Openings per year</td><td>" + commas(d.openings) + "</td></tr>" +
        "<tr><td>Median wage, 2025</td><td>" + (isNaN(d.median_wage) ? "not reported" : dollars(d.median_wage)) + "</td></tr>" +
        "<tr><td>Entry education</td><td>" + d.education + "</td></tr>" +
        "</table>")

    drawTopSkills(skillRows[d.code])

    // the 5 closest occupations by skills. the ones from another group are the interesting ones
    simBox.append("p").html("<b>Jobs with similar skills</b> (orange rings in the bubble chart)")
    simBox.selectAll(".similarJob")
        .data(similarJobs[d.code])
        .join("div")
        .attr("class", "similarJob")
        .html(function(code) {
            var other = occByCode[code]
            var note = other.group_code == d.group_code ? "" : " <span style='color:#e6550d'>(" + other.group + ")</span>"
            return other.title + note
        })
        .on("click", function(event, code) {
            selectOcc(code)
        })
}
