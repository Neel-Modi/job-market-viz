// treemap of yearly job openings
// overview: every occupation, nested inside its major group
// after clicking a group: only that group's occupations, so the small ones get big enough to read

var tmSvg = d3.select("#svgTreemap")
var tmWidth = +tmSvg.attr("width")
var tmHeight = +tmSvg.attr("height")

function drawTreemap() {
    tmSvg.selectAll("*").remove()

    var shown = occupations
    if (selectedGroup != null)
        shown = occupations.filter(function(d) { return d.group_code == selectedGroup })

    // d3.groups gives back [[groupName, [rows]], ...] which is almost the shape d3.hierarchy wants
    var nested = d3.groups(shown, function(d) { return d.group })
    var rootData = {
        name: "all",
        children: nested.map(function(g) { return {name: g[0], children: g[1]} })
    }

    // box area = openings per year. only the occupations (leaves) have an openings value
    var root = d3.hierarchy(rootData)
        .sum(function(d) { return d.openings ? d.openings : 0 })
        .sort(function(a, b) { return b.value - a.value })

    // in the overview leave a strip at the top of each group for its name
    d3.treemap()
        .size([tmWidth, tmHeight])
        .paddingInner(1)
        .paddingTop(function(node) { return (selectedGroup == null && node.depth == 1) ? 13 : 0 })
        (root)

    // a white box behind each group so that clicking on the group's name strip also opens the group
    if (selectedGroup == null) {
        tmSvg.append("g")
            .selectAll("rect")
            .data(root.children)
            .join("rect")
            .attr("class", "cell")
            .attr("x", function(d) { return d.x0 })
            .attr("y", function(d) { return d.y0 })
            .attr("width", function(d) { return d.x1 - d.x0 })
            .attr("height", function(d) { return d.y1 - d.y0 })
            .attr("fill", "white")
            .on("click", function(event, d) {
                selectedGroup = d.children[0].data.group_code
                updateAll()
            })
    }

    tmSvg.append("g")
        .attr("class", "leaves")
        .selectAll("rect")
        .data(root.leaves())
        .join("rect")
        .attr("class", "cell")
        .attr("x", function(d) { return d.x0 })
        .attr("y", function(d) { return d.y0 })
        .attr("width", function(d) { return d.x1 - d.x0 })
        .attr("height", function(d) { return d.y1 - d.y0 })
        .attr("fill", function(d) { return growthColor(d.data.change_pct) })
        // filtered out occupations stay in place but fade, so the layout does not jump around
        .attr("opacity", function(d) { return passesFilter(d.data) ? 1 : 0.15 })
        .attr("stroke", function(d) { return d.data.code == selectedOcc ? "black" : "none" })
        .attr("stroke-width", 2.5)
        .on("mousemove", function(event, d) {
            showTooltip(event, occTooltip(d.data))
        })
        .on("mouseout", hideTooltip)
        .on("click", function(event, d) {
            // first click opens the group, a click inside an open group picks the occupation
            if (selectedGroup == null) {
                selectedGroup = d.data.group_code
                updateAll()
            }
            else {
                selectOcc(d.data.code)
            }
        })

    // occupation names, only where the box is big enough to fit some text
    var bigCells = root.leaves().filter(function(d) { return (d.x1 - d.x0) > 55 && (d.y1 - d.y0) > 14 })
    tmSvg.append("g")
        .selectAll("text")
        .data(bigCells)
        .join("text")
        .attr("x", function(d) { return d.x0 + 3 })
        .attr("y", function(d) { return d.y0 + 11 })
        .attr("font-size", "10px")
        .attr("pointer-events", "none")
        // white text on the dark boxes, dark text on the light ones
        .attr("fill", function(d) { return Math.abs(d.data.change_pct) > 12 ? "white" : "#222" })
        .attr("opacity", function(d) { return passesFilter(d.data) ? 1 : 0.3 })
        .text(function(d) {
            // about 5.5px per character at this font size
            var maxChars = Math.floor((d.x1 - d.x0 - 4) / 5.5)
            var t = d.data.title
            return t.length > maxChars ? t.substring(0, maxChars - 1) + "." : t
        })

    // group names along the top of each group (overview only)
    if (selectedGroup == null) {
        tmSvg.append("g")
            .selectAll("text")
            .data(root.children.filter(function(d) { return (d.x1 - d.x0) > 40 }))
            .join("text")
            .attr("x", function(d) { return d.x0 + 2 })
            .attr("y", function(d) { return d.y0 + 10 })
            .attr("font-size", "10px")
            .attr("font-weight", "bold")
            .attr("pointer-events", "none")
            .text(function(d) {
                var maxChars = Math.floor((d.x1 - d.x0 - 2) / 6)
                var t = d.data.name
                return t.length > maxChars ? t.substring(0, maxChars - 1) + "." : t
            })
        d3.select("#treemapTitle").text("Job openings per year by occupation group")
        d3.select("#backButton").style("display", "none")
    }
    else {
        d3.select("#treemapTitle").text("Job openings per year: " + shown[0].group)
        d3.select("#backButton").style("display", "inline")
    }
}

// color key under the treemap. 41 small rects, one for each whole percent from -20 to 20
function drawGrowthLegend() {
    var svg = d3.select("#svgGrowthLegend")
    var steps = d3.range(-20, 21)
    svg.selectAll("rect")
        .data(steps)
        .join("rect")
        .attr("x", function(d) { return 150 + (d + 20) * 6 })
        .attr("y", 4)
        .attr("width", 6)
        .attr("height", 12)
        .attr("fill", function(d) { return growthColor(d) })
    svg.append("text").attr("x", 0).attr("y", 14).attr("font-size", "11px").text("Projected growth 2025-35")
    svg.append("text").attr("x", 150).attr("y", 29).attr("font-size", "10px").text("-20% or less")
    svg.append("text").attr("x", 273).attr("y", 29).attr("font-size", "10px").attr("text-anchor", "middle").text("0%")
    svg.append("text").attr("x", 396).attr("y", 29).attr("font-size", "10px").attr("text-anchor", "end").text("+20% or more")
}
