# MMM-LocalPhotos

Display your photos from a local folder on [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) with smooth transitions.

## Screenshot

![screenshot](images/screenshot.png)

## Installation

1. Clone this repository into the MagicMirror modules directory:
```bash
cd ~/MagicMirror/modules
git clone https://github.com/chelming/MMM-LocalPhotos.git
```

2. Install dependencies:
```bash
cd MMM-LocalPhotos
npm install
```

3. Add your photos to the `uploads` directory:
```bash
cd ~/MagicMirror/modules/MMM-LocalPhotos
mkdir -p uploads
# Copy your images to this directory
```

4. Configure the module in your `config/config.js` file:
```javascript
{
  module: "MMM-LocalPhotos",
  position: "top_right",
  config: {
    imageFolderPath: "modules/MMM-LocalPhotos/uploads", // Path to your images (relative to MagicMirror root)
    updateInterval: 1000 * 60, // Change image every minute
    sort: "new", // "old", "random"
    condition: {
      fromDate: null, // Or "2018-03", RFC ... format available
      toDate: null, // Or "2019-12-25",
      minWidth: null, // Or 400
      maxWidth: null, // Or 8000
      minHeight: null, // Or 400
      maxHeight: null, // Or 8000
      minWHRatio: null,
      maxWHRatio: null,
      // WHRatio = Width/Height ratio ( ==1 : Squared Photo,   < 1 : Portraited Photo, > 1 : Landscaped Photo)
    },
    showWidth: 1080,
    showHeight: 1920,
    timeFormat: "MMM D, YYYY", // Format for the date (e.g., "Oct 20, 2024")
    showTime: false, // Whether to show the time along with the date
    fillMode: "cover", // How to scale images: "cover" (fill screen) or "contain" (show full image)
    transitionDuration: 2, // Fade transition duration in seconds
    autoInfoPosition: false, // Auto-position info based on image orientation
  }
},
```

## Configuration Options

| Option             | Description                                                                 |
|--------------------|-----------------------------------------------------------------------------|
| `imageFolderPath`  | Path to folder containing images (relative to MagicMirror root or absolute) |
| `updateInterval`   | How often to change the displayed image (in milliseconds, minimum 10 seconds) |
| `sort`             | How to sort the images: "new" (newest first), "old" (oldest first), or "random" |
| `condition`        | Object containing various filter conditions for the photos                  |
| `showWidth`        | Target display width for photos                                            |
| `showHeight`       | Target display height for photos                                           |
| `timeFormat`       | Format to display the photo's date (uses Moment.js formats like "MMM D, YYYY") |
| `showTime`         | Whether to show the time along with the date (true/false, default: false)   |
| `fillMode`         | How to scale images: "cover" (fill screen, may crop) or "contain" (show full image, may have black bars) |
| `transitionDuration` | Duration of the fade transition between images in seconds (default: 2)    |
| `autoInfoPosition` | Automatically position the photo info based on photo orientation (true/false)|

### Supported Image Formats

The module supports the following image formats:
- JPEG (.jpg, .jpeg) - with EXIF date extraction
- PNG (.png)
- GIF (.gif)
- WebP (.webp)

### Image Scaling and Display

The module provides two ways to handle images of different sizes and orientations:

- **cover**: Images will fill the available space completely, which may result in some cropping (default)
- **contain**: Images will be shown in their entirety, which may result in black bars on the sides or top/bottom

You can set this using the `fillMode` configuration option.

### Smooth Transitions

Images will smoothly fade from one to the next based on the `transitionDuration` setting (in seconds). The module maintains two image containers for a seamless crossfade effect, ensuring that transitions are smooth and there are no "black flashes" between images.

### Date and Time Display

For JPEG images, the module extracts the date and time from EXIF metadata (when available). This shows the actual date when the photo was taken, not when the file was modified. For other image formats or when EXIF data is not available, the module falls back to using the file's modification date.

## Recent Changes

- Improved image transition system for smoother fades
- Fixed header display issues
- Enhanced CSS for better performance and compatibility
- Added better image preloading for smoother experience
- Fixed date extraction from EXIF metadata

## License

MIT
