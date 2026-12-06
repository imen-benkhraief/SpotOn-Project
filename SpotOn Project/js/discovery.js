/* ==========================================================================
   SpotOn - Events discovery and contact form logic
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  // Mobile menu
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");

      const isOpen = mainNav.classList.contains("open");
      menuToggle.setAttribute("aria-expanded", isOpen);
    });
  }

  /* ------------------------------------------------------------------------
     Events page
     ------------------------------------------------------------------------ */
  const eventsGrid = document.getElementById("eventsGrid");

  if (eventsGrid) {
  function getEvents() {
    const initialEvents =
      typeof EVENTS_DATA !== "undefined" ? EVENTS_DATA : [];

    const saved = localStorage.getItem("spoton_events");

    if (!saved) {
      localStorage.setItem("spoton_events", JSON.stringify(initialEvents));
      return initialEvents;
    }

    const savedEvents = JSON.parse(saved);

    // Add new events from data.js while keeping saved updates for existing events.
    const events = initialEvents.map((event) => {
      const savedEvent = savedEvents.find((item) => item.id === event.id);
      return savedEvent ? { ...event, ...savedEvent } : event;
    });

    // Keep any saved events that are not in data.js.
    savedEvents.forEach((savedEvent) => {
      if (!events.some((event) => event.id === savedEvent.id)) {
        events.push(savedEvent);
      }
    });

    localStorage.setItem("spoton_events", JSON.stringify(events));
    return events;
  }

    const eventSearch = document.getElementById("eventSearch");
    const categoryFilter = document.getElementById("categoryFilter");
    const cityFilter = document.getElementById("cityFilter");
    const resetFilters = document.getElementById("resetFilters");
    const emptyResetBtn = document.getElementById("emptyResetBtn");
    const noEventsFound = document.getElementById("noEventsFound");
    const eventCount = document.getElementById("eventCount");

    let events = getEvents();

    // Read category from URL if available
    const urlCategory =
      new URLSearchParams(window.location.search).get("category");

    if (urlCategory) {
      categoryFilter.value = urlCategory;
    }

    // Fill city dropdown
    const cities = [];

    events.forEach((event) => {
      if (!cities.includes(event.city)) {
        cities.push(event.city);
      }
    });

    cities.sort();

    cities.forEach((city) => {
      const option = document.createElement("option");
      option.value = city;
      option.textContent = city;
      cityFilter.appendChild(option);
    });

    function renderEvents() {
      const searchText = eventSearch.value.toLowerCase().trim();
      const selectedCategory = categoryFilter.value;
      const selectedCity = cityFilter.value;

      const filteredEvents = events.filter((event) => {
        const matchesSearch =
          event.title.toLowerCase().includes(searchText) ||
          event.city.toLowerCase().includes(searchText) ||
          event.venue.toLowerCase().includes(searchText);

        const matchesCategory =
          selectedCategory === "All" ||
          event.category === selectedCategory;

        const matchesCity =
          selectedCity === "All" ||
          event.city === selectedCity;

        return (
          matchesSearch &&
          matchesCategory &&
          matchesCity &&
          event.status !== "Canceled"
        );
      });

      eventCount.textContent = filteredEvents.length;

      if (filteredEvents.length === 0) {
        eventsGrid.innerHTML = "";
        noEventsFound.hidden = false;
        return;
      }

      noEventsFound.hidden = true;

      eventsGrid.innerHTML = filteredEvents
        .map((event) => {
          const soldOut =
            event.seatsRemaining <= 0 ||
            event.status === "Sold Out";

          return `
            <article class="event-card">
              <img
                src="${event.image}"
                alt="${event.title}"
              >

              <div class="event-card-body">
                <span class="event-badge">${event.category}</span>

                <h3>${event.title}</h3>

                <p class="event-card-meta">
                  ${event.date} &bull; ${event.city}
                </p>

                <p class="event-card-meta">
                  ${event.venue}
                </p>

                <p class="event-card-meta">
                  ${
                    soldOut
                      ? "Sold Out"
                      : `${event.seatsRemaining} seats left`
                  }
                </p>

                <div class="event-card-footer">
                  <span class="event-price">
                    ${event.price.toFixed(2)} TND
                  </span>

                  ${
                    soldOut
                      ? `<span class="btn-outline">Sold Out</span>`
                      : `<a href="booking.html?id=${event.id}" class="btn">
                          Book
                        </a>`
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join("");
    }

    function resetEventFilters() {
      eventSearch.value = "";
      categoryFilter.value = "All";
      cityFilter.value = "All";
      renderEvents();
    }

    eventSearch.addEventListener("input", renderEvents);
    categoryFilter.addEventListener("change", renderEvents);
    cityFilter.addEventListener("change", renderEvents);
    resetFilters.addEventListener("click", resetEventFilters);

    if (emptyResetBtn) {
      emptyResetBtn.addEventListener("click", resetEventFilters);
    }

    renderEvents();
  }

  /* ------------------------------------------------------------------------
     Contact page
     ------------------------------------------------------------------------ */
  const contactForm = document.getElementById("contactForm");

  if (contactForm) {
    const contactError =
      document.getElementById("contactError");

    const successDialog =
      document.getElementById("contactSuccessDialog");

    const closeDialog =
      document.getElementById("closeContactDialog");

    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      const name =
        document.getElementById("contactName").value.trim();

      if (name.length < 3) {
        contactError.hidden = false;
        contactError.textContent =
          "Please enter a full name with at least 3 characters.";
        return;
      }

      contactError.hidden = true;

      const message = {
        name: name,
        email:
          document.getElementById("contactEmail").value.trim(),
        phone:
          document.getElementById("contactPhone").value.trim(),
        subject:
          document.getElementById("contactSubject").value,
        message:
          document.getElementById("contactMessage").value.trim()
      };

      const oldMessages =
        JSON.parse(localStorage.getItem("spoton_messages") || "[]");

      oldMessages.push(message);

      localStorage.setItem(
        "spoton_messages",
        JSON.stringify(oldMessages)
      );

      contactForm.reset();

      if (typeof successDialog.showModal === "function") {
        successDialog.showModal();
      } else {
        alert("Thank you! Your message has been sent.");
      }
    });

    closeDialog.addEventListener("click", () => {
      successDialog.close();
    });
  }
});