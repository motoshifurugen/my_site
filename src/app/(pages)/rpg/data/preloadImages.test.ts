// Issue #647: ChapterPlayer から data/preloadImages.ts へ移す preloadAllImages の動きを固定する。
//
// - 画像が 1 枚終わる（onload か onerror）たびに、終わった枚数から
//   Math.round((終わった枚数 / 全体の枚数) * 100) を onProgress に渡す
// - onerror の画像も数に入れ、Promise は reject しないで、全部終わったときに resolve する
// - { src } の形なら .src を、文字列ならその文字列を img.src に入れる
//
// node には window.Image が無いので、画像を作る関数に偽の Image を渡して確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preloadAllImages } from './preloadImages'

// テストの側から onload / onerror を起こせる偽の Image
class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  src = ''

  load(): void {
    assert.ok(this.onload, 'onload が設定されていない')
    this.onload()
  }

  fail(): void {
    assert.ok(this.onerror, 'onerror が設定されていない')
    this.onerror()
  }
}

// 作った偽の Image を、作った順に残すファクトリ
const createFakeImageFactory = () => {
  const created: FakeImage[] = []
  const createImage = () => {
    const image = new FakeImage()
    created.push(image)
    return image
  }
  return { created, createImage }
}

// Promise が終わったか（resolve / reject）を、待たずに後から見られるようにする
const watchSettlement = (promise: Promise<void>) => {
  const state: { status: 'pending' | 'resolved' | 'rejected' } = {
    status: 'pending',
  }
  promise.then(
    () => {
      state.status = 'resolved'
    },
    () => {
      state.status = 'rejected'
    },
  )
  return state
}

// 溜まっているマイクロタスク（Promise.all の後続など）を全部流す
const flushPromises = () =>
  new Promise<void>((resolve) => {
    setImmediate(resolve)
  })

test('preloadAllImages: 全部 onload になると進み具合が増えていき、最後の 1 枚で 100 が届いて resolve する', async () => {
  // Given: 4 枚の画像
  const { created, createImage } = createFakeImageFactory()
  const progress: number[] = []
  const promise = preloadAllImages(
    ['/a.png', '/b.png', '/c.png', '/d.png'],
    (value) => progress.push(value),
    createImage,
  )
  const settlement = watchSettlement(promise)

  // Then: 一覧の枚数だけ画像を作る
  assert.equal(created.length, 4)

  // When: 一覧の並びと違う順で 3 枚が onload になる
  created[2].load()
  created[0].load()
  created[3].load()
  await flushPromises()

  // Then: 終わった枚数で進み具合が増え、まだ resolve しない
  assert.deepEqual(progress, [25, 50, 75])
  assert.equal(settlement.status, 'pending')

  // When: 最後の 1 枚が onload になる
  created[1].load()
  await flushPromises()

  // Then: 最後に 100 が 1 回だけ届き、resolve する
  assert.deepEqual(progress, [25, 50, 75, 100])
  assert.equal(settlement.status, 'resolved')
  await promise
})

test('preloadAllImages: onerror の画像も数に入り、reject しないで resolve する', async () => {
  // Given: 4 枚の画像
  const { created, createImage } = createFakeImageFactory()
  const progress: number[] = []
  const promise = preloadAllImages(
    ['/a.png', '/b.png', '/c.png', '/d.png'],
    (value) => progress.push(value),
    createImage,
  )
  const settlement = watchSettlement(promise)

  // When: 2 枚目と 4 枚目が onerror、残りが onload になる（最後の 1 枚は onerror）
  created[0].load()
  created[1].fail()
  created[2].load()
  await flushPromises()

  // Then: onerror の画像も数に入り、まだ resolve しない
  assert.deepEqual(progress, [25, 50, 75])
  assert.equal(settlement.status, 'pending')

  // When: 最後の 1 枚が onerror になる
  created[3].fail()
  await flushPromises()

  // Then: 100 が届き、reject しないで resolve する
  assert.deepEqual(progress, [25, 50, 75, 100])
  assert.equal(settlement.status, 'resolved')
  await assert.doesNotReject(promise)
})

test('preloadAllImages: 3 枚のように割り切れない数でも、Math.round で丸めた整数 33, 67, 100 が届く', async () => {
  // Given: 3 枚の画像
  const { created, createImage } = createFakeImageFactory()
  const progress: number[] = []
  const promise = preloadAllImages(
    ['/a.png', '/b.png', '/c.png'],
    (value) => progress.push(value),
    createImage,
  )

  // When: 3 枚とも onload になる
  created[0].load()
  created[1].load()
  created[2].load()
  await promise

  // Then: 切り捨て（66）や小数ではなく、四捨五入した整数が届く
  assert.deepEqual(progress, [33, 67, 100])
})

test('preloadAllImages: { src } の形の画像なら、その src を img.src に入れる', async () => {
  // Given: { src } の形の画像 2 枚（next/image の StaticImageData と同じ形）
  const { created, createImage } = createFakeImageFactory()
  const promise = preloadAllImages(
    [
      { src: '/_next/static/media/a.png' },
      { src: '/_next/static/media/b.png' },
    ],
    () => {},
    createImage,
  )

  // Then: 作った画像の src に、それぞれの src が入る
  assert.deepEqual(created.map((image) => image.src).sort(), [
    '/_next/static/media/a.png',
    '/_next/static/media/b.png',
  ])

  created.forEach((image) => image.load())
  await promise
})

test('preloadAllImages: 文字列の画像なら、その文字列を img.src に入れる', async () => {
  // Given: 文字列の画像 2 枚
  const { created, createImage } = createFakeImageFactory()
  const promise = preloadAllImages(
    ['/img/a.png', '/img/b.png'],
    () => {},
    createImage,
  )

  // Then: 作った画像の src に、それぞれの文字列が入る
  assert.deepEqual(created.map((image) => image.src).sort(), [
    '/img/a.png',
    '/img/b.png',
  ])

  created.forEach((image) => image.load())
  await promise
})
