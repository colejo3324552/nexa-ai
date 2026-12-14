
(() => {
    "use strict";

    const STORAGE_KEY = "nexa_weather_location";
    const WEATHER_WORDS =
        /\b(weather|forecast|temperature|snow|snowfall|rain|precipitation|wind|ice accumulation|icy conditions)\b/i;

    const WEATHER_FOLLOW_UP =
        /\b(what about|how about|and|tomorrow|tonight|this weekend|next week|the next day|the rest of the week|there|here|those conditions)\b/i;

    function getSavedLocation() {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            if (!saved) return null;

            const location = JSON.parse(saved);

            if (
                typeof location.latitude !== "number" ||
                typeof location.longitude !== "number" ||
                !Number.isFinite(location.latitude) ||
                !Number.isFinite(location.longitude) ||
                location.latitude < -90 ||
                location.latitude > 90 ||
                location.longitude < -180 ||
                location.longitude > 180
            ) {
                sessionStorage.removeItem(STORAGE_KEY);
                return null;
            }

            return location;
        } catch {
            return null;
        }
    }

    function saveLocation(latitude, longitude) {
        const location = {
            latitude: Number(latitude.toFixed(2)),
            longitude: Number(longitude.toFixed(2))
        };

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(location)
        );

        return location;
    }

    function createLocationCard() {
        if (document.getElementById("nexa-location-card")) return;

        const card = document.createElement("section");
        card.id = "nexa-location-card";

        card.style.cssText = [
            "margin: 16px auto",
            "padding: 15px",
            "width: min(100% - 30px, 720px)",
            "box-sizing: border-box",
            "border: 1px solid rgba(128,128,128,.25)",
            "border-radius: 14px",
            "background: var(--card-bg, rgba(128,128,128,.07))",
            "color: inherit",
            "font: inherit"
        ].join(";");

        const heading = document.createElement("div");
        heading.textContent = "📍 Set your weather location";
        heading.style.cssText =
            "font-weight: 700; margin-bottom: 6px;";

        const description = document.createElement("div");
        description.textContent =
            "Share your approximate location so NEXA can check local weather and forecasts. Your location is only attached to weather-related requests during this browser session.";
        description.style.cssText =
            "font-size: 13px; opacity: .75; line-height: 1.5; margin-bottom: 12px;";

        const buttons = document.createElement("div");
        buttons.style.cssText =
            "display: flex; flex-wrap: wrap; gap: 8px;";

        const shareButton = document.createElement("button");
        shareButton.type = "button";
        shareButton.textContent = "Share my location";
        shareButton.style.cssText =
            "padding: 9px 13px; border: 0; border-radius: 9px; cursor: pointer; font: inherit; font-weight: 600;";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "Remove location";
        removeButton.style.cssText =
            "padding: 9px 13px; border: 1px solid rgba(128,128,128,.35); border-radius: 9px; background: transparent; color: inherit; cursor: pointer; font: inherit;";

        const status = document.createElement("div");
        status.id = "nexa-location-status";
        status.setAttribute("aria-live", "polite");
        status.style.cssText =
            "font-size: 12px; opacity: .8; margin-top: 10px;";

        function updateStatus() {
            const saved = getSavedLocation();

            if (saved) {
                status.textContent =
                    "Location is set for this browser session. NEXA will use it by default for weather questions.";
                removeButton.disabled = false;
                removeButton.style.opacity = "1";
            } else {
                status.textContent =
                    "No location shared. You can still ask about weather by naming a city.";
                removeButton.disabled = true;
                removeButton.style.opacity = ".5";
            }
        }

        shareButton.addEventListener("click", () => {
            if (!navigator.geolocation) {
                status.textContent =
                    "This browser does not support location sharing.";
                return;
            }

            shareButton.disabled = true;
            shareButton.textContent = "Requesting location...";
            status.textContent =
                "Your browser should ask whether you want to share your location.";

            navigator.geolocation.getCurrentPosition(
                position => {
                    saveLocation(
                        position.coords.latitude,
                        position.coords.longitude
                    );

                    shareButton.disabled = false;
                    shareButton.textContent = "Update my location";
                    updateStatus();
                },
                error => {
                    shareButton.disabled = false;
                    shareButton.textContent = "Share my location";

                    if (error.code === error.PERMISSION_DENIED) {
                        status.textContent =
                            "Location permission was denied. You can enable it in your browser settings or type a city when asking about weather.";
                    } else if (error.code === error.TIMEOUT) {
                        status.textContent =
                            "The location request timed out. Please try again.";
                    } else {
                        status.textContent =
                            "NEXA couldn't get your location. You can still type a city when asking about weather.";
                    }
                },
                {
                    enableHighAccuracy: false,
                    timeout: 15000,
                    maximumAge: 300000
                }
            );
        });

        removeButton.addEventListener("click", () => {
            sessionStorage.removeItem(STORAGE_KEY);
            shareButton.textContent = "Share my location";
            updateStatus();
        });

        buttons.append(shareButton, removeButton);
        card.append(heading, description, buttons, status);

        const chatArea = document.getElementById("chatArea");
        const messages = document.getElementById("messages");

        if (chatArea) {
            chatArea.insertBefore(card, chatArea.firstChild);
        } else if (messages?.parentElement) {
            messages.parentElement.insertBefore(
                card,
                messages.parentElement.firstChild
            );
        } else {
            document.body.insertBefore(card, document.body.firstChild);
        }

        updateStatus();
    }

    function shouldAttachLocation(body) {
        if (!Array.isArray(body.messages)) return false;

        const messages = body.messages.slice(-8);
        const lastMessage = messages[messages.length - 1];

        if (
            !lastMessage ||
            lastMessage.role !== "user" ||
            typeof lastMessage.content !== "string"
        ) {
            return false;
        }

        const currentText = lastMessage.content;

        if (WEATHER_WORDS.test(currentText)) return true;

        const isFollowUp = WEATHER_FOLLOW_UP.test(currentText);

        if (!isFollowUp) return false;

        return messages
            .slice(0, -1)
            .some(message =>
                message &&
                message.role === "user" &&
                typeof message.content === "string" &&
                WEATHER_WORDS.test(message.content)
            );
    }

    // Attach the saved coordinates only to weather-related requests.
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (resource, options = {}) => {
        const url =
            typeof resource === "string"
                ? resource
                : resource?.url || "";

        if (
            !url.includes("workers.dev") ||
            !options.body ||
            typeof options.body !== "string"
        ) {
            return originalFetch(resource, options);
        }

        try {
            const body = JSON.parse(options.body);
            const location = getSavedLocation();

            if (location && shouldAttachLocation(body)) {
                body.location = location;

                options = {
                    ...options,
                    body: JSON.stringify(body)
                };
            }
        } catch (error) {
            console.warn("NEXA location attachment skipped:", error);
        }

        return originalFetch(resource, options);
    };

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            createLocationCard,
            { once: true }
        );
    } else {
        createLocationCard();
    }
})();
