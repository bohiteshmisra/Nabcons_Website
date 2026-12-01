
(function () {
  'use strict';

  /* =========================================================
     1. MAP ELEMENT
  ========================================================= */

  const mapElement = document.getElementById('india-project-map');

  if (!mapElement) {
    console.error('India project map element not found.');
    return;
  }

  const geoJsonUrl = '/india-states.geojson';


  /* =========================================================
     2. NABCONS STATE-WISE PROJECT DATA
  ========================================================= */

   let projectData = {};
const apiBaseUrl =
  (window.location.port === '4200' ||
   window.location.port === '50908')
    ? 'http://localhost:5139'
    : '';

const projectCountsUrl =
  `${apiBaseUrl}/api/public/projects/state-counts`;

  function normalizeStateName(name) {
  return String(name || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function loadProjectCounts() {
  return fetch(projectCountsUrl)
    .then(response => {
      if (!response.ok) {
        throw new Error(
          `Unable to load project counts. HTTP ${response.status}`
        );
      }

      return response.json();
    })
    .then(data => {
      projectData = {};

      (data.records || []).forEach(item => {
        if (item.state) {
          const stateName = normalizeStateName(item.state);

          projectData[normalizeStateName(stateName)] =
            Number(item.projectCount) || 0;
        }
      });

      console.log("PROJECT DATA:", projectData);
    })
    .catch(error => {
      console.error(
        "Unable to load NABCONS project counts:",
        error
      );

      projectData = {};
    });
}
  /* =========================================================
     3. STATE NAME NORMALIZATION
  ========================================================= */

  const stateAliases = {
    'orissa': 'odisha',
    'telengana': 'telangana',
    'andhra pradesh new': 'andhra pradesh',
    'jammu and kashmir': 'jammu and kashmir',
    'jammu kashmir': 'jammu and kashmir',
    'andaman and nicobar': 'andaman and nicobar islands',
    'andaman and nicobar island': 'andaman and nicobar islands',
    'andaman nicobar islands': 'andaman and nicobar islands',
    'nct of delhi': 'delhi',
    'pondicherry': 'puducherry'
  };

  function getCanonicalStateName(name) {

    const normalized = normalizeStateName(name);

    return stateAliases[normalized] || normalized;
  }

  function getProjectCount(stateName) {

    const targetName = getCanonicalStateName(stateName);

    const matchedKey = Object.keys(projectData).find(
      key => getCanonicalStateName(key) === targetName
    );

    return matchedKey ? projectData[matchedKey] : 0;
  }


  /* =========================================================
     4. DYNAMIC GREEN COLOUR CALCULATION
  ========================================================= */

 function getProjectRange() {
  const projectCounts = Object.values(projectData)
    .filter(count => count > 0);

  return {
    minProjects: projectCounts.length
      ? Math.min(...projectCounts)
      : 0,
    maxProjects: projectCounts.length
      ? Math.max(...projectCounts)
      : 0
  };
}

  function getStateColor(projectCount) {

  if (projectCount <= 0) {
    return '#edf5eb';
  }

  const { minProjects, maxProjects } = getProjectRange();

  const ratio = maxProjects === minProjects
    ? 1
    : Math.min(
        1,
        Math.max(
          0,
          (projectCount - minProjects) /
          (maxProjects - minProjects)
        )
      );

  const startColor = [220, 245, 225];
  const endColor = [20, 100, 50];

  const red = Math.round(
    startColor[0] +
    (endColor[0] - startColor[0]) * ratio
  );

  const green = Math.round(
    startColor[1] +
    (endColor[1] - startColor[1]) * ratio
  );

  const blue = Math.round(
    startColor[2] +
    (endColor[2] - startColor[2]) * ratio
  );

  return `rgb(${red}, ${green}, ${blue})`;
}


  /* =========================================================
     5. CREATE TOOLTIP
  ========================================================= */

 const tooltip = document.createElement('div');

tooltip.className = 'state-project-tooltip';

tooltip.style.display = 'none';
tooltip.style.position = 'fixed';
tooltip.style.pointerEvents = 'none';
tooltip.style.zIndex = '999999';

document.body.appendChild(tooltip);


  function showTooltip(stateName, mouseX, mouseY) {

    const projectCount = getProjectCount(stateName);
    if (
  normalizeStateName(stateName).includes('bihar')
) {
  console.log('BIHAR MAP FEATURE:', {
    stateName: stateName,
    projectCount: projectCount,
    color: getStateColor(projectCount)
  });
}

    tooltip.innerHTML = `
      <div class="tooltip-state-label">
        NABCONS PROJECTS
      </div>

      <div class="tooltip-state-name">
        ${stateName}
      </div>

      <div class="tooltip-project-count">
        <strong>${projectCount}</strong>
        <span>Running Projects</span>
      </div>
    `;

    tooltip.style.display = 'block';

    const offset = 18;

    let left = mouseX + offset;
    let top = mouseY + offset;

    const tooltipWidth = tooltip.offsetWidth;
    const tooltipHeight = tooltip.offsetHeight;

    if (left + tooltipWidth > window.innerWidth - 15) {
      left = mouseX - tooltipWidth - offset;
    }

    if (top + tooltipHeight > window.innerHeight - 15) {
      top = mouseY - tooltipHeight - offset;
    }

    tooltip.style.left = `${Math.max(10, left)}px`;
    tooltip.style.top = `${Math.max(10, top)}px`;
  }


  function hideTooltip() {
    tooltip.style.display = 'none';
  }


  /* =========================================================
     6. MAP PROJECTION
  ========================================================= */

  function createMap(geoJson) {

    const features = geoJson.features || [];

    if (!features.length) {
      console.error('No geographic features found.');
      return;
    }

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    function processCoordinates(coords) {

      if (
        typeof coords[0] === 'number' &&
        typeof coords[1] === 'number'
      ) {

        minLon = Math.min(minLon, coords[0]);
        maxLon = Math.max(maxLon, coords[0]);

        minLat = Math.min(minLat, coords[1]);
        maxLat = Math.max(maxLat, coords[1]);

        return;
      }

      coords.forEach(processCoordinates);
    }

    features.forEach(feature => {

      if (feature.geometry?.coordinates) {
        processCoordinates(feature.geometry.coordinates);
      }

    });

    const width = 800;
    const height = 900;
    const padding = 35;

    const scaleX = (width - padding * 2) / (maxLon - minLon);
    const scaleY = (height - padding * 2) / (maxLat - minLat);

    const scale = Math.min(scaleX, scaleY);

    const mapWidth = (maxLon - minLon) * scale;
    const mapHeight = (maxLat - minLat) * scale;

    const offsetX = (width - mapWidth) / 2;
    const offsetY = (height - mapHeight) / 2;

    function project(coordinate) {

      const lon = coordinate[0];
      const lat = coordinate[1];

      const x = offsetX + (lon - minLon) * scale;

      const y = height - offsetY - (lat - minLat) * scale;

      return [x, y];
    }


    /* =====================================================
       7. CONVERT GEOJSON TO SVG PATH
    ===================================================== */

    function ringToPath(ring) {

      if (!ring.length) {
        return '';
      }

      let path = '';

      ring.forEach((coordinate, index) => {

        const point = project(coordinate);

        if (index === 0) {
          path += `M ${point[0]} ${point[1]} `;
        } else {
          path += `L ${point[0]} ${point[1]} `;
        }

      });

      return path + 'Z';
    }


    function geometryToPath(geometry) {

      if (!geometry) {
        return '';
      }

      if (geometry.type === 'Polygon') {

        return geometry.coordinates
          .map(ringToPath)
          .join(' ');
      }

      if (geometry.type === 'MultiPolygon') {

        return geometry.coordinates
          .map(polygon =>
            polygon.map(ringToPath).join(' ')
          )
          .join(' ');
      }

      return '';
    }


    /* =====================================================
       8. DRAW STATE MAP
    ===================================================== */

    mapElement.innerHTML = '';

    features.forEach(feature => {

      const pathData = geometryToPath(feature.geometry);

      if (!pathData) {
        return;
      }

      const properties = feature.properties || {};

      const stateName =
        properties.STATE ||
        properties.st_nm ||
        properties.NAME_1 ||
        properties.name ||
        properties.NAME ||
        properties.state ||
        'Unknown State';

      const projectCount = getProjectCount(stateName);

      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path'
      );

      path.setAttribute('d', pathData);

      path.setAttribute('class', 'india-state');

      path.setAttribute('data-state', stateName);

      path.setAttribute('data-project-count', projectCount);

      path.setAttribute(
        'aria-label',
        `${stateName}: ${projectCount} projects`
      );

      path.style.fill = getStateColor(projectCount);

      path.style.cursor = 'pointer';

      /* STATE HOVER */

      
/* STATE HOVER */

path.addEventListener('mouseenter', event => {

  // Highlight the selected state
  path.classList.add('state-hover');

  showTooltip(
    stateName,
    event.clientX,
    event.clientY
  );

});

      /* TOOLTIP MOVEMENT */

     path.addEventListener('mousemove', event => {

    console.log('HOVER:', stateName);

    showTooltip(
      stateName,
      event.clientX,
      event.clientY
    );

});

      /* STATE MOUSE LEAVE */

      path.addEventListener('mouseleave', () => {

        path.classList.remove('state-hover');

        hideTooltip();

      });

      /* TOUCH / CLICK */

      path.addEventListener('click', event => {

        showTooltip(
          stateName,
          event.clientX,
          event.clientY
        );

      });

      mapElement.appendChild(path);

    });

    console.log(
      'NABCONS India map loaded successfully.',
      features.length,
      'geographic features.'
    );
  }


  /* =========================================================
     9. LOAD GEOJSON AND INITIALIZE MAP
  ========================================================= */

 Promise.all([
  fetch(geoJsonUrl).then(response => {

    if (!response.ok) {
      throw new Error(
        `Unable to load India GeoJSON. HTTP ${response.status}`
      );
    }

    return response.json();

  }),

  loadProjectCounts()

])

  .then(([geoJson]) => {

    createMap(geoJson);

  })

  .catch(error => {

    console.error('India map error:', error);

  });


})();
