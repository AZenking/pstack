import { defineCheck } from 'orca/testing'

export default defineCheck({
  default: {},
  chinese: {
    persisted: {
      plugin: {
        'pstack-locale': 'zh'
      }
    }
  }
})
