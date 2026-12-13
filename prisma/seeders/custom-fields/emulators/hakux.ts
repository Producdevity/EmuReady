import { CustomFieldType } from '@orm'
import { defineCustomFieldConfig } from '../config'
import {
  AVERAGE_FPS_FIELD,
  DRIVER_VERSION_FIELD,
  EMULATOR_VERSION_FIELD,
  GAME_VERSION_FIELD,
  MEDIA_URL_FIELD,
  YOUTUBE_FIELD,
} from '../reportFields'
import { type EmulatorCustomFieldConfig } from '../sync'

// The settings a game can override in hakuX v1.3.0 (rfandango/hakuX@a90f01e, data/GameSettings.kt),
// with the app's defaults (data/AppPrefs.kt) and labels (res/values/strings.xml). Values are the
// stored preference values. Language is left out: it changes text, not how a game runs.
export const customFieldConfigs: EmulatorCustomFieldConfig[] = [
  {
    emulator: 'hakuX',
    config: defineCustomFieldConfig([
      ['General', [EMULATOR_VERSION_FIELD, DRIVER_VERSION_FIELD]],
      [
        'Graphics',
        [
          {
            name: 'render_scale',
            label: 'Resolution scale',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '1', label: '1x (native)' },
              { value: '2', label: '2x' },
              { value: '3', label: '3x' },
              { value: '4', label: '4x' },
            ],
            defaultValue: '1',
          },
          {
            name: 'aspect_ratio',
            label: 'Aspect ratio',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'auto', label: 'Auto' },
              { value: '4:3', label: '4:3' },
              { value: '16:9', label: '16:9' },
              { value: 'stretch', label: 'Stretch to the screen' },
            ],
            defaultValue: 'auto',
          },
          {
            name: 'upscale_filter',
            label: 'Upscaling filter',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'bilinear', label: 'Bilinear' },
              { value: 'sgsr', label: 'Snapdragon GSR' },
            ],
            defaultValue: 'bilinear',
          },
          {
            name: 'fxaa',
            label: 'FXAA anti-aliasing',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'async_shaders',
            label: 'Asynchronous shader compilation',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'prebuild_shaders',
            label: 'Build cached shaders before starting',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'uncap_fps',
            label: 'Uncapped frame rate',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
        ],
      ],
      [
        'Console video',
        [
          {
            name: 'video_screen_format',
            label: 'Screen format',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'normal', label: 'Normal (4:3)' },
              { value: 'letterbox', label: 'Letterbox' },
              { value: 'widescreen', label: 'Widescreen (16:9)' },
            ],
            defaultValue: 'normal',
          },
          {
            name: 'video_480p',
            label: '480p',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'video_720p',
            label: '720p',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'video_1080i',
            label: '1080i',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'video_pal60',
            label: 'PAL 60 Hz',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'video_av_pack',
            label: 'Video cable',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'hdtv', label: 'HDTV (component)' },
              { value: 'standard', label: 'Standard AV (composite)' },
              { value: 'svideo', label: 'S-Video' },
            ],
            defaultValue: 'hdtv',
          },
        ],
      ],
      ['Game', [GAME_VERSION_FIELD, AVERAGE_FPS_FIELD]],
      ['Media', [MEDIA_URL_FIELD, YOUTUBE_FIELD]],
    ]),
  },
]
