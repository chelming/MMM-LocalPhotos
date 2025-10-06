// MMM-LocalPhotos
//
// Magic Mirror Module for displaying local photos with smooth transitions
//

Module.register("MMM-LocalPhotos", {
  defaults: {
    // Local folder path to read images from (relative to MagicMirror root)
    imageFolderPath: "modules/MMM-LocalPhotos/uploads",
    updateInterval: 1000 * 30, // minimum 10 seconds.
    sort: "random", // "old", "random"
    condition: {
      fromDate: null, // Or "2018-03", RFC ... format available
      toDate: null, // Or "2019-12-25",
      minWidth: null, // Or 400
      maxWidth: null, // Or 8000
      minHeight: null, // Or 400yo
      maxHeight: null, // Or 8000
      minWHRatio: null,
      maxWHRatio: null,
      // WHRatio = Width/Height ratio ( ==1 : Squared Photo,   < 1 : Portraited Photo, > 1 : Landscaped Photo)
    },
    showWidth: 1080, // These values will be used for quality of displayed photos
    showHeight: 1920,
    timeFormat: "MMM D, YYYY", // Date format (e.g., "Oct 20, 2024")
    showTime: false, // Whether to show the time along with the date
    fillMode: "cover", // How to scale images: "cover" (fill screen, may crop) or "contain" (show full image, may have black bars)
    transitionDuration: 2, // Transition duration in seconds
    autoInfoPosition: false,
  },
  requiresVersion: "2.24.0",

  // Module state variables
  suspended: false,
  
  // Load required CSS files
  getStyles: function() {
    return ["MMM-LocalPhotos.css"];
  },

  start: function () {
    this.photos = [];
    this.scanned = [];
    this.updateTimer = null;
    this.index = 0;
    this.needMorePicsFlag = true;
    this.firstScan = true;
    this.viewReady = false;
    this.transitionInProgress = false;
    
    // Enforce minimum update interval
    if (this.config.updateInterval < 1000 * 10) {
      this.config.updateInterval = 1000 * 10;
    }
    
    // Enforce minimum transition duration
    if (this.config.transitionDuration < 0.5) {
      this.config.transitionDuration = 0.5;
    }
    
    this.config.condition = Object.assign({}, this.defaults.condition, this.config.condition);
    this.sendSocketNotification("INIT", this.config);
  },

  getHeader: function () {
    return this.data.header || ""; // Return empty string if header is undefined
  },

  getDom: function () {
    const wrapper = document.createElement("div");
    wrapper.className = "MMM-LocalPhotos";
    
    // Show loading if no photos available
    if (this.photos.length === 0) {
      const loadingElem = document.createElement("div");
      loadingElem.className = "loading";
      loadingElem.innerHTML = this.translate("LOADING");
      wrapper.appendChild(loadingElem);
      return wrapper;
    }

    // Create slideshow container
    const slideshow = document.createElement("div");
    slideshow.className = "slideshow";
    wrapper.appendChild(slideshow);
    
    // Set CSS variables at the top level
    wrapper.style.setProperty("--transition-duration", `${this.config.transitionDuration}s`);
    wrapper.style.setProperty("--fill-mode", this.config.fillMode);
    
    // Store a reference to the slideshow for later use
    this.slideshowContainer = slideshow;
    
    // Initialize with first image
    if (this.photos.length > 0 && !this.viewReady) {
      // Create and display first image wrapper
      const firstWrapper = this.createImageWrapper(this.photos[this.index], "active");
      this.slideshowContainer.appendChild(firstWrapper);
      
      this.scheduleUpdate();
      this.viewReady = true;
    }
    
    return wrapper;
  },
  
  /**
   * Preload an image to ensure smooth transitions
   */
  preloadImage: function(src) {
    const img = new Image();
    img.src = src;
  },

  /**
   * Create a new image wrapper element
   * @param {Object} photo - Photo object with path and timestamp
   * @param {string} className - CSS class to apply (active, incoming, exiting)
   * @return {HTMLElement} - The created image wrapper element
   */
  createImageWrapper: function(photo, className = "") {
    // Create wrapper for the image
    const wrapper = document.createElement("div");
    wrapper.className = `image-wrapper ${className}`;
    
    // Create image element
    const img = document.createElement("img");
    img.src = photo.path;
    
    // Add transition listener to help with timing
    wrapper.addEventListener("transitionend", (event) => {
      // Only handle opacity transitions
      if (event.propertyName === "opacity" && wrapper.classList.contains("exiting")) {
        // Marked for removal - safe to remove now that transition is complete
        if (wrapper.parentNode) {
          wrapper.parentNode.removeChild(wrapper);
        }
      }
    });
    
    // Add orientation detection
    img.onload = () => {
      const whRatio = img.naturalWidth / img.naturalHeight;
      if (whRatio > 1.0) {
        img.classList.add("landscape");
      } else if (whRatio < 1.0) {
        img.classList.add("portrait");
      } else {
        img.classList.add("square");
      }
    };
    
    wrapper.appendChild(img);
    
    // Add timestamp if available
    if (photo.timestamp) {
      const info = document.createElement("div");
      const autoPosition = this.config.autoInfoPosition;
      info.classList.add("info");
      if (autoPosition) info.classList.add("auto");
      
      const dateTime = document.createElement("div");
      dateTime.classList.add("datetime");
      
      let formattedDate;
      if (this.config.showTime) {
        formattedDate = moment(photo.timestamp).format(this.config.timeFormat + " h:mm A");
      } else {
        formattedDate = moment(photo.timestamp).format(this.config.timeFormat);
      }
      
      dateTime.innerHTML = formattedDate;
      info.appendChild(dateTime);
      wrapper.appendChild(info);
    }
    
    return wrapper;
  },

  /**
   * Schedule the next photo update
   */
  scheduleUpdate: function() {
    if (this.updateTimer) {
      clearTimeout(this.updateTimer);
    }
    
    this.updateTimer = setTimeout(() => {
      this.updatePhoto();
    }, this.config.updateInterval);
  },
  
  /**
   * Update to the next photo with animation
   */
  updatePhoto: function() {
    if (!this.slideshowContainer || this.photos.length <= 1) {
      this.scheduleUpdate();
      return;
    }
    
    // Advance to the next index in the photos array
    this.index = (this.index + 1) % this.photos.length;
    const photo = this.photos[this.index];
    
    // Find current active wrapper
    const activeWrapper = this.slideshowContainer.querySelector(".image-wrapper.active");
    if (!activeWrapper) {
      // If no active wrapper exists, create one
      const newWrapper = this.createImageWrapper(photo, "active");
      this.slideshowContainer.appendChild(newWrapper);
      this.scheduleUpdate();
      return;
    }
    
    // Create new wrapper for the incoming image
    const newWrapper = this.createImageWrapper(photo, "next");
    this.slideshowContainer.appendChild(newWrapper);
    
    // Preload the next image
    const nextIndex = (this.index + 1) % this.photos.length;
    this.preloadImage(this.photos[nextIndex].path);
    
    // Request more photos if we've gone through all of them
    if (this.index === 0 && this.needMorePicsFlag) {
      this.sendSocketNotification("NEED_MORE_PICS", {});
      this.needMorePicsFlag = false;
    }
    
    // Start transition
    // Add a small delay to ensure the DOM has time to render the new element
    setTimeout(() => {
      // Make the new image active
      newWrapper.classList.replace("next", "active");
      
      // Mark the old image as exiting (it will start fading out)
      // It will be removed automatically by the transitionend event handler
      activeWrapper.classList.replace("active", "exiting");
      
      // Add a fallback cleanup in case the transition event doesn't fire
      const transitionDuration = this.config.transitionDuration * 1000;
      setTimeout(() => {
        if (activeWrapper && activeWrapper.parentNode) {
          activeWrapper.parentNode.removeChild(activeWrapper);
        }
      }, transitionDuration * 2); // Generous timeout as a fallback
    }, 50);
    
    // Schedule the next update
    this.scheduleUpdate();
  },

  suspend: function() {
    this.suspended = true;
    if (this.updateTimer) {
      clearTimeout(this.updateTimer);
    }
  },

  resume: function() {
    this.suspended = false;
    if (this.viewReady) {
      this.scheduleUpdate();
    }
  },

  socketNotificationReceived: function (notification, payload) {
    switch (notification) {
      case "PHOTOS_UPDATED":
        this.photos = payload;
        if (this.photos.length > 0) {
          // Update the DOM on first scan
          if (this.firstScan) {
            this.firstScan = false;
            this.updateDom();
          }
        }
        this.needMorePicsFlag = true;
        break;
    }
  },
});