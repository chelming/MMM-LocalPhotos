"use strict";

const fs = require("fs");
const { readdir, stat } = require("fs/promises");
const path = require("path");
const moment = require("moment");
const NodeHelper = require("node_helper");
const Log = require("logger");
const { shuffle } = require("./shuffle.js");
const ExifParser = require("exif-parser");

/**
 * Image extensions we want to support
 */
const VALID_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

module.exports = NodeHelper.create({
  start: function () {
    this.config = {};
    this.scanTimer = null;
    this.scanInterval = 1000 * 60 * 10; // Scan for new photos every 10 minutes
    this.photos = [];
    this.uploads_path = "";
    
    // Create uploads directory if it doesn't exist
    this.uploads_path = path.resolve(this.path, "uploads");
    if (!fs.existsSync(this.uploads_path)) {
      fs.mkdirSync(this.uploads_path);
    }
  },

  socketNotificationReceived: function (notification, payload) {
    switch (notification) {
      case "INIT":
        this.initializeAfterLoading(payload);
        break;
      case "NEED_MORE_PICS":
        this.sendSocketNotification("PHOTOS_UPDATED", this.photos);
        break;
    }
  },

  initializeAfterLoading: async function (config) {
    this.config = config;
    
    // If custom path is specified, use it (resolve relative to MagicMirror root)
    if (this.config.imageFolderPath) {
      // Convert relative path to absolute path from MagicMirror root
      if (!path.isAbsolute(this.config.imageFolderPath)) {
        const magicMirrorRoot = path.resolve(this.path, "../..");
        this.uploads_path = path.resolve(magicMirrorRoot, this.config.imageFolderPath);
      } else {
        this.uploads_path = this.config.imageFolderPath;
      }
    }
    
    // Make sure the directory exists
    if (!fs.existsSync(this.uploads_path)) {
      Log.log(`[MMM-LocalPhotos] Creating directory: ${this.uploads_path}`);
      fs.mkdirSync(this.uploads_path, { recursive: true });
    }

    // Start the scanning process
    await this.scanLocalPhotos();
    
    // Schedule regular scans
    clearInterval(this.scanTimer);
    this.scanTimer = setInterval(() => {
      this.scanLocalPhotos();
    }, this.scanInterval);
  },

  scanLocalPhotos: async function () {
    try {
      Log.log("[MMM-LocalPhotos] Scanning for local photos");
      const files = await readdir(this.uploads_path);
      const photoPromises = files.map(async (file) => {
        const filePath = path.join(this.uploads_path, file);
        const extension = path.extname(file).toLowerCase();
        
        // Skip files that aren't images
        if (!VALID_EXTENSIONS.includes(extension)) {
          return null;
        }
        
        try {
          const stats = await stat(filePath);
          
          // Skip directories
          if (stats.isDirectory()) {
            return null;
          }
          
          // Create a relative path that works in browser
          const relativePath = path.join('/modules', 'MMM-LocalPhotos', 'uploads', file);
          
          // Try to get EXIF data for date information
          let exifDate = null;
          if (extension === '.jpg' || extension === '.jpeg') {
            try {
              const buffer = fs.readFileSync(filePath);
              // Parse EXIF data
              const parser = ExifParser.create(buffer);
              const result = parser.parse();
              
              // Try to get the original date/time from EXIF
              if (result && result.tags) {
                const dateTimeOriginal = result.tags.DateTimeOriginal;
                const createDate = result.tags.CreateDate;
                
                if (dateTimeOriginal) {
                  // Convert UNIX timestamp to Date object
                  exifDate = new Date(dateTimeOriginal * 1000);
                  
                  // Add subsecond time if available
                  if (result.tags.SubSecTimeOriginal) {
                    const ms = parseInt(result.tags.SubSecTimeOriginal) || 0;
                    exifDate.setMilliseconds(ms);
                  }
                  
                  Log.log(`[MMM-LocalPhotos] EXIF date found for ${file}: ${exifDate}`);
                } else if (createDate) {
                  exifDate = new Date(createDate * 1000);
                  Log.log(`[MMM-LocalPhotos] EXIF creation date found for ${file}: ${exifDate}`);
                }
              }
            } catch (exifErr) {
              Log.debug(`[MMM-LocalPhotos] Could not read EXIF data for ${file}: ${exifErr}`);
            }
          }
          
          return {
            path: relativePath,
            filename: file,
            timestamp: exifDate || stats.mtime, // Use EXIF date if available, fall back to file modification time
            timestampSource: exifDate ? 'exif' : 'file',
            fileSize: stats.size,
          };
        } catch (err) {
          Log.error(`[MMM-LocalPhotos] Error reading file ${file}: ${err}`);
          return null;
        }
      });
      
      // Wait for all file processing to complete and filter out nulls
      const photos = (await Promise.all(photoPromises)).filter(photo => photo !== null);
      
      // Sort photos according to configuration
      if (photos.length > 0) {
        if (this.config.sort === "random") {
          this.photos = shuffle(photos);
        } else if (this.config.sort === "old") {
          this.photos = photos.sort((a, b) => a.timestamp - b.timestamp);
        } else {
          // Default: "new" - newest first
          this.photos = photos.sort((a, b) => b.timestamp - a.timestamp);
        }
        
        // Apply date filters if configured
        if (this.config.condition.fromDate || this.config.condition.toDate) {
          const fromDate = this.config.condition.fromDate ? moment(this.config.condition.fromDate) : null;
          const toDate = this.config.condition.toDate ? moment(this.config.condition.toDate) : null;
          
          this.photos = this.photos.filter(photo => {
            const photoDate = moment(photo.timestamp);
            return (!fromDate || photoDate.isAfter(fromDate)) && 
                   (!toDate || photoDate.isBefore(toDate));
          });
        }
        
        Log.log(`[MMM-LocalPhotos] Found ${this.photos.length} photos`);
        this.sendSocketNotification("PHOTOS_UPDATED", this.photos);
      } else {
        Log.log("[MMM-LocalPhotos] No photos found in uploads directory");
      }
    } catch (err) {
      Log.error(`[MMM-LocalPhotos] Error scanning local photos: ${err}`);
    }
  },
});