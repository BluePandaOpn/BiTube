import { Comment } from "../models/comment.model.js";
import { isDatabaseConnected } from "../config/db.js";

const demoCommentsByVideo = {
  "demo-1": [
    {
      _id: "demo-c-1",
      videoId: "demo-1",
      author: "Ana Dev",
      content: "Muy buen flujo para separar frontend y backend. Claro y aplicable.",
      likes: 8,
      createdAt: "2026-02-20T16:10:00.000Z"
    },
    {
      _id: "demo-c-2",
      videoId: "demo-1",
      author: "CodeMaster",
      content: "Me gusto el enfoque modular. Podrian agregar mas ejemplos de testing.",
      likes: 3,
      createdAt: "2026-02-21T09:45:00.000Z"
    }
  ],
  "demo-2": [
    {
      _id: "demo-c-3",
      videoId: "demo-2",
      author: "UXFlow",
      content: "Tip rapido y util. El estilo visual quedo limpio.",
      likes: 12,
      createdAt: "2026-02-21T19:20:00.000Z"
    }
  ]
};

function transformComment(comment) {
  return {
    id: String(comment._id),
    videoId: String(comment.videoId),
    author: comment.author,
    content: comment.content,
    likes: Number(comment.likes || 0),
    createdAt:
      comment.createdAt instanceof Date
        ? comment.createdAt.toISOString()
        : String(comment.createdAt || new Date().toISOString())
  };
}

function getSortedDemoComments(videoId, sort) {
  const items = [...(demoCommentsByVideo[videoId] || [])];
  if (sort === "top") {
    return items.sort((a, b) => {
      const likesDiff = Number(b.likes || 0) - Number(a.likes || 0);
      if (likesDiff !== 0) return likesDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function parseSort(value) {
  return value === "top" ? "top" : "recent";
}

export async function getVideoComments(req, res) {
  try {
    const videoId = req.params.id;
    const sort = parseSort(req.query.sort?.toString());

    if (isDatabaseConnected()) {
      const dbSort = sort === "top" ? { likes: -1, createdAt: -1 } : { createdAt: -1 };
      const comments = await Comment.find({ videoId }).sort(dbSort as any).limit(200);

      return res.status(200).json({
        meta: { total: comments.length, sort, source: "database" },
        comments: comments.map(transformComment)
      });
    }

    const demoComments = getSortedDemoComments(videoId, sort);
    return res.status(200).json({
      meta: { total: demoComments.length, sort, source: "demo" },
      comments: demoComments.map(transformComment)
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible cargar los comentarios.",
      error: error.message
    });
  }
}

export async function createVideoComment(req, res) {
  try {
    const videoId = req.params.id;
    const author = req.body?.author?.toString().trim() || "Usuario BiTube";
    const content = req.body?.content?.toString().trim();

    if (!content || content.length < 2) {
      return res.status(400).json({ message: "El comentario debe tener al menos 2 caracteres." });
    }

    if (content.length > 600) {
      return res.status(400).json({ message: "El comentario no puede superar 600 caracteres." });
    }

    if (isDatabaseConnected()) {
      const created = await Comment.create({ videoId, author, content });
      return res.status(201).json({
        message: "Comentario publicado.",
        comment: transformComment(created)
      });
    }

    const createdDemoComment = {
      _id: `demo-c-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      videoId,
      author,
      content,
      likes: 0,
      createdAt: new Date().toISOString()
    };

    if (!demoCommentsByVideo[videoId]) {
      demoCommentsByVideo[videoId] = [];
    }
    demoCommentsByVideo[videoId].unshift(createdDemoComment);

    return res.status(201).json({
      message: "Comentario publicado en modo demo.",
      comment: transformComment(createdDemoComment)
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible publicar el comentario.",
      error: error.message
    });
  }
}

export async function likeVideoComment(req, res) {
  try {
    const videoId = req.params.id;
    const commentId = req.params.commentId;

    if (isDatabaseConnected()) {
      const updated = await Comment.findOneAndUpdate(
        { _id: commentId, videoId },
        { $inc: { likes: 1 } },
        { new: true }
      );

      if (!updated) {
        return res.status(404).json({ message: "Comentario no encontrado." });
      }

      return res.status(200).json({
        message: "Like registrado.",
        comment: transformComment(updated)
      });
    }

    const collection = demoCommentsByVideo[videoId] || [];
    const comment = collection.find((item) => String(item._id) === commentId);

    if (!comment) {
      return res.status(404).json({ message: "Comentario no encontrado en modo demo." });
    }

    comment.likes = Number(comment.likes || 0) + 1;

    return res.status(200).json({
      message: "Like registrado en modo demo.",
      comment: transformComment(comment)
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible registrar el like del comentario.",
      error: error.message
    });
  }
}
